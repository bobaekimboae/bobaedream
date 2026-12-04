<template>
  <v-container class="py-6 cat-page" style="max-width: 1200px">
    <CategoryConnBar title="필드 사전" desc="모든 차량 유형이 같이 쓰는 칸(제조사 · 연식 · 적재용량 …)이에요. 어느 카테고리에 둘지는 「카테고리 트리 › 필드 배치」에서 정해요.">
      <v-btn color="primary" :prepend-icon="mdiPlus" @click="openEdit(null)">필드 추가</v-btn>
    </CategoryConnBar>

    <section class="admin-card">
      <div class="pa-3"><v-text-field v-model="q" placeholder="이름 · 키 찾기" density="compact" :prepend-inner-icon="mdiMagnify" hide-details clearable style="max-width: 320px" /></div>
      <div class="tbl-wrap">
        <table class="tbl">
          <thead><tr><th>이름</th><th>키</th><th>종류</th><th>단위</th><th>앞 칸</th><th class="r">선택지</th><th class="r">쓰는 곳</th><th /></tr></thead>
          <tbody>
            <tr v-for="f in list" :key="f.id">
              <td><strong>{{ f.label }}</strong></td>
              <td><code>{{ f.key }}</code></td>
              <td>{{ TYPE_LABEL[f.type] ?? f.type }}</td>
              <td>{{ f.unit ?? '-' }}</td>
              <td>{{ f.parent_key ? labelOf(f.parent_key) : '-' }}</td>
              <td class="r num">{{ f.options.length || '-' }}</td>
              <td class="r num">{{ f.used_by }}</td>
              <td class="r"><v-btn size="small" variant="text" @click="openEdit(f)">고치기</v-btn></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <v-dialog v-model="open" max-width="560" scrollable>
      <v-card rounded="lg">
        <v-card-title class="pt-5 px-6">{{ editing ? `「${editing.label}」 고치기` : '필드 추가' }}</v-card-title>
        <v-card-text class="px-6 d-flex flex-column ga-3">
          <v-text-field v-model="d.key" label="키(영문)" :disabled="!!editing" hint="만든 뒤에는 바꿀 수 없어요(검색 색인 이름)" persistent-hint :error-messages="err('key', '영문 소문자로 시작 · 겹치지 않게 · 기본 칸 이름(price 등) 제외')" />
          <v-text-field v-model="d.label" label="이름" maxlength="40" :error-messages="err('label')" />
          <div class="d-flex ga-3">
            <v-select v-model="d.type" :items="typeItems" label="종류" :error-messages="err('type')" />
            <v-text-field v-model="d.unit" label="단위" maxlength="10" style="max-width: 140px" />
          </div>
          <v-select v-model="d.parent_key" :items="parentItems" label="앞 칸(이 칸 선택지가 앞 칸 값에 따라 바뀜)" :error-messages="err('parent_key')" />
          <v-textarea v-if="d.type === 'select' || d.type === 'multiselect'" v-model="d.optionsText" label="선택지(한 줄에 하나: 값|이름 또는 값|이름|앞 칸 값)" rows="6" :error-messages="err('options', '선택지를 확인해 주세요(값 겹침 · 빈 줄).')" class="mono" />
        </v-card-text>
        <v-card-actions class="px-6 pb-5">
          <v-btn v-if="editing" variant="text" color="error" @click="remove">지우기</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">취소</v-btn>
          <v-btn color="primary" variant="flat" :loading="busy" @click="save">{{ editing ? '저장' : '만들기' }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <CategoryToast />
  </v-container>
</template>

<script setup lang="ts">
import { mdiMagnify, mdiPlus } from '@mdi/js'
import { FIELD_TYPES, type AdminField, type Field, type FieldOption } from '~/lib/category/types'

const store = useCategoryStore()
await store.init()
const TYPE_LABEL: Record<string, string> = { select: '하나 고르기', multiselect: '여러 개 고르기', range: '범위(최소~최대)', number: '숫자', text: '글자', boolean: '예/아니오' }
const typeItems = FIELD_TYPES.map((t) => ({ title: TYPE_LABEL[t], value: t }))
const q = ref('')
const list = computed(() => { const s = q.value.trim().toLowerCase(); return store.fields.filter((f) => !s || f.label.toLowerCase().includes(s) || f.key.includes(s)) })
const labelOf = (k: string) => store.fields.find((f) => f.key === k)?.label ?? k

const open = ref(false); const busy = ref(false); const bad = ref<string[]>([])
const editing = ref<AdminField | null>(null)
const d = reactive({ key: '', label: '', type: 'select', unit: '', parent_key: null as string | null, optionsText: '' })
const parentItems = computed(() => [{ title: '(없음)', value: null }, ...store.fields.filter((f) => f.key !== editing.value?.key && (f.type === 'select' || f.type === 'multiselect')).map((f) => ({ title: `${f.label} (${f.key})`, value: f.key }))])
const err = (k: string, msg = '값을 확인해 주세요.') => (bad.value.some((b) => b === k || b.startsWith(`${k}.`)) ? msg : undefined)

function openEdit(f: AdminField | null) {
  editing.value = f; bad.value = []
  Object.assign(d, f ? { key: f.key, label: f.label, type: f.type, unit: f.unit ?? '', parent_key: f.parent_key, optionsText: f.options.map((o) => [o.value, o.label, o.parent].filter(Boolean).join('|')).join('\n') } : { key: '', label: '', type: 'select', unit: '', parent_key: null, optionsText: '' })
  open.value = true
}
function parseOptions(): FieldOption[] {
  return d.optionsText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [value = '', label = '', parent] = l.split('|').map((x) => x.trim()); return { value, label: label || value, ...(parent ? { parent } : {}) } })
}
async function save() {
  busy.value = true
  const body: Partial<Field> = { label: d.label.trim(), type: d.type, unit: d.unit.trim() || null, parent_key: d.parent_key, options: d.type === 'select' || d.type === 'multiselect' ? parseOptions() : [] }
  const r = editing.value
    ? await store.run((api) => api.updateField(editing.value!.id, body), '저장했어요.')
    : await store.run((api) => api.createField({ ...body, key: d.key.trim() }), '필드를 만들었어요.')
  busy.value = false
  if (r.ok) open.value = false; else bad.value = r.error?.fields ?? []
}
async function remove() {
  const r = await store.run((api) => api.deleteField(editing.value!.id), '지웠어요.')
  if (r.ok) open.value = false
}
</script>

<style scoped lang="scss">
.tbl-wrap { overflow-x: auto; }
.tbl { width: 100%; border-collapse: collapse; font-size: 14px; min-width: 720px; }
.tbl th { text-align: left; font-size: 12px; font-weight: 600; color: #707070; padding: 8px 12px; border-bottom: 1px solid #e4e7ec; white-space: nowrap; }
.tbl td { padding: 4px 12px; height: 48px; border-bottom: 1px solid #f1f2f4; }
.r { text-align: right; }
code { font-size: 12px; background: #f4f5f7; padding: 2px 6px; border-radius: 4px; }
.mono :deep(textarea) { font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
</style>
