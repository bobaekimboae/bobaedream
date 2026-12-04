<template>
  <form class="nf" @submit.prevent="save">
    <div class="grid2">
      <v-text-field v-model="f.name" label="이름" maxlength="40" :error-messages="err('name', '1~40자로 적어 주세요.')" />
      <v-text-field v-model="f.code" label="주소 이름(영문)" maxlength="60" hint="예: truck-cargo · 사용자 주소와 검색 색인에 쓰여요" persistent-hint :error-messages="err('code', '영문 소문자 · 숫자 · 하이픈, 겹치지 않게')" />
    </div>

    <div>
      <p class="lbl">종류</p>
      <div class="pill-row wrap" role="radiogroup" aria-label="노드 종류">
        <button v-for="k in KINDS" :key="k" type="button" class="pill" role="radio" :aria-checked="f.kind === k" :aria-pressed="f.kind === k" @click="f.kind = k">{{ KIND_LABEL[k] }}</button>
      </div>
      <p class="muted small mt-1">{{ KIND_HELP[f.kind] }}</p>
    </div>

    <div class="grid2">
      <v-select v-model="f.parent_id" :items="parentItems" label="부모" :error-messages="err('parent_id', '자기 자신이나 하위 노드 아래로는 옮길 수 없어요.')" />
      <v-select v-if="f.kind !== 'shortcut' && f.kind !== 'collection'" v-model="f.vehicle_type" :items="vtItems" label="차량 유형(매물 원장)" hint="비우면 부모 값을 따라요" persistent-hint />
      <v-autocomplete v-if="f.kind === 'shortcut'" v-model="f.target_id" :items="targetItems" label="가리킬 노드" :error-messages="err('target_id')" />
    </div>

    <div>
      <p class="lbl">상태</p>
      <div class="pill-row" role="radiogroup" aria-label="상태">
        <button v-for="s in STATUSES" :key="s" type="button" class="pill" role="radio" :aria-checked="f.status === s" :aria-pressed="f.status === s" @click="f.status = s">{{ STATUS_LABEL[s] }}</button>
      </div>
      <p class="muted small mt-1">준비 = 만들어만 둠 · 시범 = ?pilot=1 로만 보임 · 공개 = 모두에게 · 닫기 = 숨김(매물은 그대로)</p>
    </div>

    <div class="sw">
      <v-switch v-if="f.kind === 'primary'" v-model="f.allow_listing" label="매물 등록 허용" color="primary" hide-details density="compact" inset />
      <v-switch v-model="f.show_main" label="메인 노출" color="primary" hide-details density="compact" inset />
      <v-switch v-if="f.kind !== 'shortcut'" v-model="f.inherit_fields" label="부모 필드 물려받기" color="primary" hide-details density="compact" inset />
    </div>

    <section v-if="f.kind === 'query' || f.kind === 'theme'" class="rule">
      <div class="d-flex align-center ga-2 mb-2 flex-wrap">
        <strong class="sec-title">조건</strong>
        <div class="pill-row" role="radiogroup" aria-label="조건 묶는 방법">
          <button type="button" class="pill" :aria-pressed="joinMode === 'all'" @click="joinMode = 'all'">모두 맞음</button>
          <button type="button" class="pill" :aria-pressed="joinMode === 'any'" @click="joinMode = 'any'">하나라도 맞음</button>
        </div>
      </div>
      <div v-for="(c, i) in conds" :key="i" class="cond">
        <v-select v-model="c.field" :items="condFields" label="칸" density="compact" />
        <v-select v-model="c.op" :items="opItems" label="비교" density="compact" />
        <v-text-field v-model="c.value" label="값" density="compact" :hint="valueHint(c.op)" />
        <v-btn icon variant="text" size="small" aria-label="조건 빼기" @click="conds.splice(i, 1)"><v-icon :icon="mdiClose" /></v-btn>
      </div>
      <v-btn variant="text" size="small" :prepend-icon="mdiPlus" @click="conds.push({ field: 'vehicle_type', op: '=', value: '' })">조건 추가</v-btn>
      <div v-if="f.kind === 'theme'" class="grid2 mt-2">
        <v-autocomplete v-model="include" :items="codeItems" label="항상 포함할 카테고리" multiple chips closable-chips density="compact" />
        <v-autocomplete v-model="exclude" :items="codeItems" label="빼 둘 카테고리" multiple chips closable-chips density="compact" />
      </div>
      <p class="muted small mt-1">값에 now-25 처럼 쓰면 「올해 - 25」로 계산돼요(올드카 만 25년).</p>
    </section>

    <v-textarea v-model="f.description" label="메모(관리자만 봄)" rows="2" auto-grow maxlength="200" counter />

    <div class="d-flex ga-2 justify-end flex-wrap">
      <v-btn v-if="node" variant="text" color="error" :disabled="busy" @click="emit('delete')">지우기</v-btn>
      <v-spacer />
      <v-btn v-if="!node" variant="text" @click="emit('cancel')">취소</v-btn>
      <v-btn type="submit" color="primary" variant="flat" :loading="busy">{{ node ? '저장' : '만들기' }}</v-btn>
    </div>
  </form>
</template>

<script setup lang="ts">
import { mdiClose, mdiPlus } from '@mdi/js'
import { BASE_FIELDS, KINDS, KIND_HELP, KIND_LABEL, OPS, OP_LABEL, STATUSES, STATUS_LABEL, VEHICLE_TYPES, VT_LABEL, type AdminNode, type Cond, type Kind, type Node, type Rule, type Status } from '~/lib/category/types'

const props = defineProps<{ node?: AdminNode | null; parentId?: number | null }>()
const emit = defineEmits<{ saved: [node: Node]; cancel: []; delete: [] }>()
const store = useCategoryStore()
const busy = ref(false)
const bad = ref<string[]>([])

interface FormState { name: string; code: string; kind: Kind; parent_id: number | null; vehicle_type: string | null; status: Status; allow_listing: boolean; show_main: boolean; inherit_fields: boolean; target_id: number | null; description: string }
const f = reactive<FormState>({ name: '', code: '', kind: 'primary', parent_id: null, vehicle_type: null, status: 'prep', allow_listing: false, show_main: false, inherit_fields: true, target_id: null, description: '' })
const joinMode = ref<'all' | 'any'>('all')
const conds = ref<{ field: string; op: string; value: string }[]>([])
const include = ref<string[]>([])
const exclude = ref<string[]>([])

const show = (v: unknown) => (Array.isArray(v) ? v.join(', ') : String(v ?? ''))
function fill() {
  const n = props.node
  bad.value = []
  Object.assign(f, n
    ? { name: n.name, code: n.code, kind: n.kind, parent_id: n.parent_id, vehicle_type: n.vehicle_type, status: n.status, allow_listing: n.allow_listing, show_main: n.show_main, inherit_fields: n.inherit_fields, target_id: n.target_id, description: n.description ?? '' }
    : { name: '', code: '', kind: 'primary', parent_id: props.parentId ?? null, vehicle_type: null, status: 'prep', allow_listing: false, show_main: false, inherit_fields: true, target_id: null, description: '' })
  const rule = n?.rule ?? null
  joinMode.value = rule?.any ? 'any' : 'all'
  conds.value = ((rule?.all ?? rule?.any ?? []) as Cond[]).filter((c) => 'field' in c).map((c) => ({ field: c.field, op: c.op, value: show(c.value) }))
  include.value = [...(rule?.include ?? [])]; exclude.value = [...(rule?.exclude ?? [])]
}
watch(() => [props.node, props.parentId], fill, { immediate: true })

const descendants = computed(() => {
  const out = new Set<number>()
  const walk = (id: number) => { out.add(id); store.nodes.filter((n) => n.parent_id === id).forEach((n) => walk(n.id)) }
  if (props.node) walk(props.node.id)
  return out
})
const parentItems = computed(() => [{ title: '(최상위 · 1뎁스)', value: null }, ...store.nodes.filter((n) => n.kind !== 'shortcut' && !descendants.value.has(n.id)).map((n) => ({ title: `${n.name} (${n.code})`, value: n.id }))])
const vtItems = [{ title: '(부모 따름)', value: null }, ...VEHICLE_TYPES.map((v) => ({ title: `${VT_LABEL[v]} · ${v}`, value: v }))]
const targetItems = computed(() => store.nodes.filter((n) => n.kind !== 'shortcut' && n.id !== props.node?.id).map((n) => ({ title: `${n.name} (${n.code})`, value: n.id })))
const codeItems = computed(() => store.nodes.filter((n) => n.id !== props.node?.id).map((n) => ({ title: `${n.name} (${n.code})`, value: n.code })))
const condFields = computed(() => [...BASE_FIELDS.map((k) => ({ title: `${k} (기본)`, value: k })), ...store.fields.map((x) => ({ title: `${x.label} (${x.key})`, value: x.key }))])
const opItems = OPS.map((o) => ({ title: `${o} ${OP_LABEL[o]}`, value: o }))
const valueHint = (op: string) => (op === 'in' || op === 'not_in' ? '쉼표로 여러 개' : op === 'between' ? '최소, 최대' : '')

const err = (k: string, msg = '값을 확인해 주세요.') => (bad.value.some((b) => b === k || b.startsWith(`${k}.`)) ? msg : undefined)
const parseOne = (s: string): unknown => (/^-?\d+(\.\d+)?$/.test(s.trim()) ? Number(s.trim()) : s.trim())
function buildRule(): Rule | null {
  if (f.kind !== 'query' && f.kind !== 'theme') return null
  const list = conds.value.filter((c) => c.field && c.op).map((c) => ({ field: c.field, op: c.op, value: ['in', 'not_in', 'between'].includes(c.op) ? c.value.split(',').map(parseOne).filter((x) => x !== '') : parseOne(c.value) }))
  const r: Rule = { [joinMode.value]: list }
  if (f.kind === 'theme') { r.include = [...include.value]; r.exclude = [...exclude.value] }
  return r
}

async function save() {
  busy.value = true
  const body: Partial<Node> = {
    name: f.name.trim(), code: f.code.trim(), kind: f.kind, parent_id: f.parent_id, status: f.status, show_main: f.show_main,
    allow_listing: f.kind === 'primary' ? f.allow_listing : false, inherit_fields: f.inherit_fields,
    vehicle_type: f.kind === 'shortcut' || f.kind === 'collection' ? null : f.vehicle_type,
    target_id: f.kind === 'shortcut' ? f.target_id : null, rule: buildRule(), description: f.description.trim() || null,
  }
  const r = props.node
    ? await store.run((api) => api.updateCategory(props.node!.id, body), '저장했어요. 배포해야 사용자 화면에 나가요.')
    : await store.run((api) => api.createCategory(body), '만들었어요. 배포해야 사용자 화면에 나가요.')
  busy.value = false
  if (r.ok) { bad.value = []; emit('saved', r.data) } else bad.value = r.error?.fields ?? []
}
</script>

<style scoped lang="scss">
.nf { display: flex; flex-direction: column; gap: 16px; }
.grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 700px) { .grid2 { grid-template-columns: 1fr; } }
.lbl { font-size: 13px; font-weight: 600; color: #595959; margin: 0 0 6px; }
.wrap { flex-wrap: wrap; }
.sw { display: flex; flex-wrap: wrap; gap: 4px 24px; }
.rule { border: 1px solid #e4e7ec; border-radius: 12px; padding: 12px; background: #fafbfc; }
.cond { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.4fr) 36px; gap: 8px; align-items: start; margin-bottom: 8px; }
@media (max-width: 700px) { .cond { grid-template-columns: 1fr 36px; } }
</style>
