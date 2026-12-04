<template>
  <v-container class="py-6 cat-page" style="max-width: 1280px">
    <CategoryConnBar title="카테고리 트리" desc="차량 유형 · 하위 카테고리 · 조건/테마/바로가기를 편집해요. 바꾼 내용은 배포해야 사용자 화면에 나가요.">
      <v-btn color="primary" :prepend-icon="mdiPlus" @click="startCreate(null)">1뎁스 추가</v-btn>
    </CategoryConnBar>

    <div class="cols">
      <section class="admin-card pane-tree" aria-label="카테고리 트리">
        <div class="d-flex align-center ga-2 pa-3 pb-1">
          <v-text-field v-model="q" placeholder="이름 · 주소 이름 찾기" density="compact" :prepend-inner-icon="mdiMagnify" hide-details clearable />
        </div>
        <div class="d-flex flex-wrap ga-1 px-3 pb-2 legend">
          <span v-for="k in KINDS" :key="k" class="d-inline-flex align-center ga-1"><CategoryKindBadge :kind="k" /></span>
        </div>
        <v-progress-linear v-if="store.loading" indeterminate color="primary" height="2" />
        <ul v-if="!q" class="tree">
          <CategoryTreeNode v-for="r in store.tree" :key="r.node.id" :row="r" :selected="selectedId" @select="select" />
        </ul>
        <ul v-else class="tree flat">
          <li v-for="n in found" :key="n.id"><button type="button" class="hit" @click="select(n.id)"><CategoryKindBadge :kind="n.kind" /> {{ n.name }} <span class="muted small">{{ n.code }}</span></button></li>
          <li v-if="!found.length" class="muted small pa-3">찾는 노드가 없어요.</li>
        </ul>
      </section>

      <section class="admin-card pane-edit">
        <template v-if="creating !== undefined">
          <div class="pa-5">
            <h2 class="sec-title mb-1">새 노드</h2>
            <p class="muted small mb-4">부모: {{ creating === null ? '최상위(1뎁스)' : store.byId(creating)?.name }}</p>
            <CategoryNodeForm :node="null" :parent-id="creating" @saved="(n) => { creating = undefined; select(n.id) }" @cancel="creating = undefined" />
          </div>
        </template>
        <template v-else-if="sel">
          <div class="pa-5 pb-0 d-flex align-center ga-2 flex-wrap">
            <CategoryKindBadge :kind="sel.kind" />
            <h2 class="sec-title">{{ sel.name }}</h2>
            <span class="muted small">{{ sel.code }}</span>
            <v-spacer />
            <v-btn v-if="sel.kind !== 'shortcut'" size="small" variant="outlined" :prepend-icon="mdiPlus" @click="startCreate(sel.id)">하위 추가</v-btn>
            <v-btn size="small" variant="text" icon :disabled="!canMove(-1)" aria-label="위로" @click="move(-1)"><v-icon :icon="mdiArrowUp" /></v-btn>
            <v-btn size="small" variant="text" icon :disabled="!canMove(1)" aria-label="아래로" @click="move(1)"><v-icon :icon="mdiArrowDown" /></v-btn>
          </div>
          <v-tabs v-model="tab" color="secondary" class="px-3">
            <v-tab value="info">기본 정보</v-tab>
            <v-tab value="fields">필드 배치 <span class="muted small ml-1">{{ sel.field_count }}</span></v-tab>
            <v-tab value="preview">사용자 화면 미리보기</v-tab>
          </v-tabs>
          <v-divider />
          <div class="pa-5">
            <CategoryNodeForm v-if="tab === 'info'" :node="sel" @saved="() => {}" @delete="confirmDelete = true" />
            <CategoryPlacementEditor v-else-if="tab === 'fields'" :node="sel" />
            <template v-else>
              <p class="muted small mb-3">편집본 기준이에요(아직 배포 안 한 변경 포함, 준비 · 닫기 상태도 보임).</p>
              <CategorySchemaPreview :schema="preview" :error="previewError" />
            </template>
          </div>
        </template>
        <div v-else class="pa-8 text-center muted">왼쪽에서 노드를 고르세요.</div>
      </section>
    </div>

    <v-dialog v-model="confirmDelete" max-width="420">
      <v-card rounded="lg">
        <v-card-title class="pt-5 px-6">「{{ sel?.name }}」 지우기</v-card-title>
        <v-card-text class="px-6">편집본에서 지워요. 배포하기 전까지 사용자 화면은 그대로예요. 공개 중이면 먼저 닫기로 바꿔야 해요.</v-card-text>
        <v-card-actions class="px-6 pb-5"><v-spacer /><v-btn variant="text" @click="confirmDelete = false">취소</v-btn><v-btn color="error" variant="flat" @click="doDelete">지우기</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
    <CategoryToast />
  </v-container>
</template>

<script setup lang="ts">
import { mdiArrowDown, mdiArrowUp, mdiMagnify, mdiPlus } from '@mdi/js'
import { KINDS, type Schema } from '~/lib/category/types'

const store = useCategoryStore()
const route = useRoute()
const router = useRouter()
await store.init()

const selectedId = ref<number | null>(null)
const creating = ref<number | null | undefined>(undefined)
const tab = ref<'info' | 'fields' | 'preview'>('info')
const q = ref('')
const confirmDelete = ref(false)
const preview = ref<Schema | null>(null)
const previewError = ref('')

const sel = computed(() => store.byId(selectedId.value) ?? null)
const found = computed(() => { const s = q.value.trim().toLowerCase(); return store.nodes.filter((n) => n.name.toLowerCase().includes(s) || n.code.includes(s)) })

function select(id: number) {
  creating.value = undefined; selectedId.value = id; q.value = ''
  const code = store.byId(id)?.code
  if (code && route.query.node !== code) router.replace({ query: { node: code } })
}
function startCreate(parent: number | null) { creating.value = parent }
watch(() => route.query.node, (c) => { const n = typeof c === 'string' ? store.byCode(c) : undefined; if (n) selectedId.value = n.id }, { immediate: true })
if (!selectedId.value && store.nodes[0]) selectedId.value = store.tree[0]?.node.id ?? null

watch([selectedId, tab, () => store.nodes], async () => {
  if (tab.value !== 'preview' || !sel.value) return
  preview.value = null; previewError.value = ''
  try { preview.value = await store.api.preview(sel.value.code) } catch (e) { previewError.value = store.fail(e)?.message ?? '미리보기를 불러오지 못했어요.' }
}, { immediate: true })

const siblings = computed(() => store.nodes.filter((n) => n.parent_id === (sel.value?.parent_id ?? null)).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id))
const canMove = (d: number) => { const i = siblings.value.findIndex((n) => n.id === sel.value?.id); return i >= 0 && i + d >= 0 && i + d < siblings.value.length }
async function move(d: number) {
  const ids = siblings.value.map((n) => n.id); const i = ids.indexOf(sel.value!.id)
  ;[ids[i], ids[i + d]] = [ids[i + d]!, ids[i]!]
  await store.run((api) => api.reorder(sel.value!.parent_id, ids), '순서를 바꿨어요.')
}
async function doDelete() {
  confirmDelete.value = false
  const id = sel.value!.id; const parent = sel.value!.parent_id
  const r = await store.run((api) => api.deleteCategory(id), '지웠어요.')
  if (r.ok) selectedId.value = parent
}
</script>

<style scoped lang="scss">
.cols { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 960px) { .cols { grid-template-columns: 1fr; } }
.pane-tree { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow: auto; }
@media (max-width: 960px) { .pane-tree { position: static; max-height: 50vh; } }
.tree { list-style: none; margin: 0; padding: 0 6px 12px; }
.hit { width: 100%; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border: 0; background: none; border-radius: 8px; cursor: pointer; font: inherit; text-align: left; &:hover { background: #f4f5f7; } }
.legend { font-size: 11px; }
</style>
