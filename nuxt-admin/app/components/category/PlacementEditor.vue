<template>
  <div>
    <v-alert v-if="node.kind === 'shortcut'" type="info" variant="tonal" density="compact">바로가기는 가리키는 노드의 필드를 그대로 써요.</v-alert>
    <template v-else>
      <div class="pill-row mb-3" role="tablist" aria-label="쓰임새">
        <button v-for="u in USAGES" :key="u" type="button" class="pill" role="tab" :aria-selected="usage === u" :aria-pressed="usage === u" @click="usage = u">
          {{ USAGE_LABEL[u] }} <span class="muted small">{{ count(u) }}</span>
        </button>
      </div>

      <p v-if="inherited.length" class="muted small mb-2">
        물려받은 칸: <span v-for="k in inherited" :key="k" class="inh">{{ label(k) }}</span>
        <span v-if="!node.inherit_fields"> · 이 노드는 물려받기를 꺼서 아래 칸만 써요.</span>
      </p>

      <table class="pt" :aria-label="`${USAGE_LABEL[usage]} 칸`">
        <thead><tr><th>칸</th><th v-if="usage === 'register'">필수</th><th v-if="usage === 'filter'">상단 칩</th><th v-if="usage === 'filter'">퀵필터 줄</th><th>물려받은 칸 끄기</th><th class="r">순서</th></tr></thead>
        <tbody>
          <tr v-for="(it, i) in rows" :key="it.field_key">
            <td><strong>{{ label(it.field_key) }}</strong> <span class="muted small">{{ it.field_key }}</span><span v-if="parentOf(it.field_key)" class="muted small"> · 「{{ label(parentOf(it.field_key)!) }}」 뒤</span></td>
            <td v-if="usage === 'register'"><v-checkbox-btn v-model="it.required" :disabled="it.hidden" :aria-label="`${label(it.field_key)} 필수`" /></td>
            <td v-if="usage === 'filter'"><v-checkbox-btn v-model="it.chip" :disabled="it.hidden" :aria-label="`${label(it.field_key)} 상단 칩`" /></td>
            <td v-if="usage === 'filter'"><v-checkbox-btn v-model="it.quick_rail" :disabled="it.hidden" :aria-label="`${label(it.field_key)} 퀵필터`" /></td>
            <td><v-checkbox-btn v-model="it.hidden" :aria-label="`${label(it.field_key)} 끄기`" /></td>
            <td class="r nowrap">
              <v-btn icon variant="text" size="x-small" :disabled="i === 0" aria-label="위로" @click="move(i, -1)"><v-icon :icon="mdiArrowUp" /></v-btn>
              <v-btn icon variant="text" size="x-small" :disabled="i === rows.length - 1" aria-label="아래로" @click="move(i, 1)"><v-icon :icon="mdiArrowDown" /></v-btn>
              <v-btn icon variant="text" size="x-small" aria-label="빼기" @click="remove(it)"><v-icon :icon="mdiClose" /></v-btn>
            </td>
          </tr>
          <tr v-if="!rows.length"><td :colspan="6" class="muted small empty">이 노드에 직접 둔 칸이 없어요.</td></tr>
        </tbody>
      </table>

      <div class="d-flex ga-2 align-center mt-3 flex-wrap">
        <v-autocomplete v-model="adding" :items="addable" label="칸 추가" density="compact" style="max-width: 320px; min-width: 220px" @update:model-value="add" />
        <v-spacer />
        <v-btn variant="text" :disabled="!dirty" @click="load">되돌리기</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!dirty" :loading="busy" @click="save">배치 저장</v-btn>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { mdiArrowDown, mdiArrowUp, mdiClose } from '@mdi/js'
import { USAGES, USAGE_LABEL, type AdminNode, type PlacementItem, type Usage } from '~/lib/category/types'

const props = defineProps<{ node: AdminNode }>()
const emit = defineEmits<{ saved: [] }>()
const store = useCategoryStore()
const usage = ref<Usage>('filter')
const items = ref<PlacementItem[]>([])
const saved = ref('')
const effective = ref<Record<string, string[]>>({})
const busy = ref(false)
const adding = ref<string | null>(null)

async function load() {
  try {
    const list = await store.api.getFields(props.node.id)
    items.value = list.map((p) => ({ ...p }))
    saved.value = JSON.stringify(items.value)
    if (props.node.kind !== 'shortcut') {
      const s = await store.api.preview(props.node.code)
      effective.value = Object.fromEntries(USAGES.map((u) => [u, s.fields[u].map((x) => x.key)]))
    }
  } catch (e) { store.fail(e) }
}
watch(() => props.node.id, load, { immediate: true })

const rows = computed(() => items.value.filter((p) => p.usage === usage.value))
const dirty = computed(() => JSON.stringify(items.value) !== saved.value)
const count = (u: Usage) => (effective.value[u]?.length ?? 0)
const label = (k: string) => store.fields.find((x) => x.key === k)?.label ?? k
const parentOf = (k: string) => store.fields.find((x) => x.key === k)?.parent_key ?? null
const inherited = computed(() => (effective.value[usage.value] ?? []).filter((k) => !rows.value.some((r) => r.field_key === k)))
const addable = computed(() => store.fields.filter((x) => !rows.value.some((r) => r.field_key === x.key)).map((x) => ({ title: `${x.label} (${x.key})`, value: x.key })))

function add(k: string | null) {
  if (!k) return
  items.value.push({ field_key: k, usage: usage.value, required: false, chip: false, quick_rail: false, hidden: false })
  nextTick(() => { adding.value = null })
}
function remove(it: PlacementItem) { items.value = items.value.filter((x) => x !== it) }
function move(i: number, d: number) {
  const list = rows.value
  const a = list[i]!, b = list[i + d]!
  const ia = items.value.indexOf(a), ib = items.value.indexOf(b)
  items.value.splice(ia, 1, b); items.value.splice(ib, 1, a)
}
async function save() {
  busy.value = true
  const r = await store.run((api) => api.replaceFields(props.node.id, items.value), '배치를 저장했어요. 배포해야 사용자 화면에 나가요.')
  busy.value = false
  if (r.ok) { await load(); emit('saved') }
}
</script>

<style scoped lang="scss">
.pt { width: 100%; border-collapse: collapse; font-size: 14px; }
.pt th { text-align: left; font-size: 12px; font-weight: 600; color: #707070; padding: 6px 8px; border-bottom: 1px solid #e4e7ec; white-space: nowrap; }
.pt td { padding: 2px 8px; border-bottom: 1px solid #f1f2f4; height: 44px; }
.r { text-align: right; }
.nowrap { white-space: nowrap; }
.empty { height: 56px; text-align: center; }
.inh { display: inline-block; margin: 0 4px 4px 0; padding: 0 8px; height: 22px; line-height: 22px; border-radius: 11px; background: #f1f2f4; color: #595959; font-size: 12px; }
</style>
