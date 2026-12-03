<template>
  <v-container v-if="!board" class="py-10" style="max-width: 560px">
    <h1 class="page-title">없는 게시판이에요</h1>
    <p class="muted mt-2 mb-6">「{{ code }}」 게시판을 찾지 못했어요.</p>
    <v-btn color="primary" to="/preview/board/blackbox">블박 게시판 보기</v-btn>
  </v-container>
  <v-container v-else class="py-6" style="max-width: 1000px">
    <p class="crumb muted">사용자 화면 미리보기 · 게시판 <NuxtLink :to="`/community/featured?tab=board&board=${code}`">관리 화면으로</NuxtLink></p>
    <div class="d-flex flex-wrap align-center ga-3 mb-2">
      <h1 class="page-title">{{ board?.name ?? code }}</h1>
      <span class="muted small">{{ board?.desc }}</span>
      <v-spacer />
      <v-switch v-if="canManage && !mobile" v-model="manage" color="primary" label="관리 모드" hide-details density="compact" />
    </div>
    <v-alert v-if="!canManage" type="info" variant="tonal" density="compact" class="mb-3">이 게시판의 지정 권한이 없어요. 왼쪽 메뉴 아래 「역할(시험용)」을 운영팀이나 이 게시판 매니저로 바꿔 보세요.</v-alert>

    <div v-if="featured.length" class="cards mb-4">
      <article v-for="x in featured" :key="x.entry.id" class="card">
        <span class="badge rec">운영자 추천</span>
        <h3>{{ x.entry.displayTitle || x.post.title }}</h3>
        <p class="muted small num">추천 {{ x.post.like }} · 댓글 {{ x.post.cmt }}</p>
      </article>
    </div>

    <div v-if="manage && selected.length" class="bulk" role="toolbar" aria-label="선택한 글 관리">
      <strong>{{ selected.length }}개 선택</strong>
      <v-btn color="primary" size="small" @click="bulk('pinned')">순위 고정</v-btn>
      <v-btn variant="outlined" size="small" color="white" @click="bulk('featured')">운영자 추천</v-btn>
      <v-btn variant="outlined" size="small" color="white" @click="bulk('main')">{{ isStaff ? '메인 추천' : '메인 검토 요청' }}</v-btn>
      <v-btn variant="text" size="small" color="#FFB4AB" @click="bulkOff">지정 해제</v-btn>
      <v-spacer />
      <span class="small" style="color: #bdbdbd">기간 {{ DEFAULT_HOURS.board / 24 }}일 · 바꾸려면 하나씩 지정</span>
    </div>

    <section class="admin-card">
      <ul class="list">
        <li class="item notice">
          <span v-if="manage" class="chk" />
          <div class="body"><span class="badge notice">공지</span>게시판 이용 안내</div>
        </li>
        <li v-for="r in rows" :key="r.post.id" :class="['item', { picked: selected.includes(r.post.id) }]">
          <span v-if="manage" class="chk">
            <input type="checkbox" :aria-label="`${r.post.title} 선택`" :checked="selected.includes(r.post.id)" @change="toggle(r.post.id)">
          </span>
          <div class="body">
            <div class="title">
              <span v-if="r.pinned" class="badge pin">인기</span>
              <span v-if="r.rec" class="badge rec">운영자 추천</span>
              <span v-if="r.req" class="badge req">메인 검토 중</span>
              <span :style="{ fontWeight: r.pinned ? 700 : 400 }">{{ r.title }}</span>
              <span class="cmt">[{{ r.post.cmt }}]</span>
            </div>
            <div class="muted small">{{ r.post.author }} · 추천 {{ r.post.like }} · 조회 {{ r.post.view.toLocaleString() }}</div>
          </div>
          <v-btn v-if="canManage && (mobile || !manage)" icon variant="text" size="small" :aria-label="`${r.post.title} 관리`" @click="openSheet(r.post.id)"><v-icon :icon="mdiDotsVertical" /></v-btn>
        </li>
      </ul>
    </section>

    <v-bottom-sheet v-model="sheet" inset>
      <v-card rounded="t-xl" class="pb-2">
        <div class="sheet-head"><strong>{{ sheetPost?.title }}</strong></div>
        <v-list density="comfortable">
          <v-list-item v-if="!sheetPinned" title="순위 고정(3일)" subtitle="목록 맨 위 「인기」 자리" @click="quick('pinned')" />
          <v-list-item v-if="!sheetRec" title="운영자 추천(3일)" subtitle="맨 앞 카드" @click="quick('featured')" />
          <v-list-item :title="isStaff ? '메인 인기글로 추천' : '메인 인기글 검토 요청'" @click="quick('main')" />
          <v-list-item title="기간·제목 정해서 지정" @click="detail" />
          <v-list-item v-if="sheetPinned || sheetRec" title="지정 해제" base-color="error" @click="offOne" />
        </v-list>
      </v-card>
    </v-bottom-sheet>

    <DesignateDialog v-model="dialog" :post-id="sheetId" default-placement="board" @done="toast" />
    <v-snackbar v-model="snack" :timeout="5000" color="secondary">
      {{ snackText }}
      <template #actions><v-btn v-if="undoList.length" variant="text" color="white" @click="undo">되돌리기</v-btn></template>
    </v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
import { mdiDotsVertical } from '@mdi/js'
import { useDisplay } from 'vuetify'
import { DEFAULT_HOURS, effectiveStatus, type Entry, type Mode } from '~/lib/featured'

const route = useRoute()
const store = useFeaturedStore()
const { smAndDown } = useDisplay()
const mobile = computed(() => smAndDown.value)
const code = computed(() => String(route.params.code))
const board = computed(() => store.boards.find((b) => b.code === code.value))
const isStaff = computed(() => store.role === 'staff')
const canManage = computed(() => isStaff.value || store.managerBoard === code.value)
const manage = ref(false)
const selected = ref<number[]>([])
const sheet = ref(false)
const sheetId = ref<number | null>(null)
const dialog = ref(false)
const snack = ref(false)
const snackText = ref('')
const undoList = ref<Entry[]>([])

watch(canManage, (v) => { if (!v) { manage.value = false; selected.value = [] } })

const active = computed(() => store.entries.filter((e) => ['live', 'scheduled', 'requested'].includes(effectiveStatus(e, store.now))))
function entryOf(postId: number, placement: 'main' | 'board', mode?: Mode) {
  return active.value.find((e) => e.postId === postId && e.placement === placement && (placement === 'main' || e.boardCode === code.value) && (!mode || e.mode === mode))
}
const featured = computed(() => store.popular('board', code.value).featured)
const rows = computed(() => {
  const list = store.posts.filter((p) => p.board === code.value && !(p.flags ?? []).includes('deleted')).map((p) => {
    const pin = entryOf(p.id, 'board', 'pinned')
    const rec = entryOf(p.id, 'board', 'featured')
    const req = active.value.find((e) => e.postId === p.id && e.status === 'requested')
    const live = pin && effectiveStatus(pin, store.now) === 'live'
    return { post: p, pinned: !!live, pinPos: pin?.position ?? 99, rec: !!rec, req: !!req, title: (live && pin?.displayTitle) || p.title }
  })
  return list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.pinPos - b.pinPos || a.post.hoursAgo - b.post.hoursAgo)
})
const sheetPost = computed(() => (sheetId.value ? store.postById(sheetId.value) : undefined))
const sheetPinned = computed(() => (sheetId.value ? !!entryOf(sheetId.value, 'board', 'pinned') : false))
const sheetRec = computed(() => (sheetId.value ? !!entryOf(sheetId.value, 'board', 'featured') : false))

function toast(msg: string, undo: Entry[] = []) { snackText.value = msg; undoList.value = undo; snack.value = true }
function toggle(id: number) { selected.value = selected.value.includes(id) ? selected.value.filter((x) => x !== id) : [...selected.value, id] }
function openSheet(id: number) { sheetId.value = id; sheet.value = true }

function designOne(postId: number, kind: Mode | 'main'): string | null {
  const placement = kind === 'main' ? 'main' : 'board'
  const mode: Mode = kind === 'main' ? 'featured' : kind
  const r = store.add({ postId, placement, boardCode: placement === 'main' ? null : code.value, mode, hours: DEFAULT_HOURS[placement] })
  return r.ok ? null : (r.error ?? '실패')
}
function quick(kind: Mode | 'main') {
  sheet.value = false
  if (!sheetId.value) return
  const err = designOne(sheetId.value, kind)
  toast(err ?? (kind === 'main' ? (isStaff.value ? '메인 인기글로 올렸어요' : '메인 인기글 후보로 운영팀에 보냈어요') : '지정했어요'))
}
function detail() { sheet.value = false; dialog.value = true }
function offOne() {
  sheet.value = false
  if (!sheetId.value) return
  const list = active.value.filter((e) => e.postId === sheetId.value && e.placement === 'board' && e.boardCode === code.value)
  const copies = list.map((e) => ({ ...e }))
  list.forEach((e) => store.remove(e.id))
  toast('지정을 해제했어요', copies)
}
function bulk(kind: Mode | 'main') {
  const ids = [...selected.value]
  const errors = ids.map((id) => designOne(id, kind)).filter(Boolean)
  selected.value = []
  const ok = ids.length - errors.length
  const limitNote = kind === 'pinned' && ids.length > 2 ? ' 고정 칸은 2개라 오래된 글은 내려갔어요.' : ''
  toast(`${ok}개 처리했어요.${errors.length ? ` ${errors.length}개는 지정할 수 없어요(${errors[0]}).` : ''}${limitNote}`)
}
function bulkOff() {
  const ids = [...selected.value]
  const list = active.value.filter((e) => ids.includes(e.postId) && e.placement === 'board' && e.boardCode === code.value)
  const copies = list.map((e) => ({ ...e }))
  list.forEach((e) => store.remove(e.id))
  selected.value = []
  toast(`${list.length}건 지정을 해제했어요`, copies)
}
function undo() { undoList.value.forEach((e) => store.restore(e)); undoList.value = []; snack.value = false }
</script>

<style scoped lang="scss">
.crumb { font-size: 13px; margin-bottom: 8px; a { color: #306bd9; margin-left: 8px; } }
.page-title { font-size: 24px; line-height: 32px; font-weight: 700; margin: 0; }
.small { font-size: 13px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.card { border: 1px solid #e4e7ec; border-radius: 12px; background: #fff; padding: 14px 16px; h3 { font-size: 15px; line-height: 21px; margin: 8px 0 4px; } }
.bulk { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; background: #222; color: #fff; border-radius: 12px; padding: 10px 12px 10px 16px; margin-bottom: 12px; }
.list { list-style: none; margin: 0; padding: 0; }
.item { display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 20px; border-top: 1px solid #f0f1f2; &:first-child { border-top: 0; } &.notice { background: #fafafa; } &.picked { background: #f7faff; } }
.chk { width: 20px; flex-shrink: 0; input { width: 18px; height: 18px; accent-color: #306bd9; } }
.body { flex: 1; min-width: 0; }
.title { font-size: 15px; display: flex; align-items: center; min-width: 0; overflow: hidden; white-space: nowrap; > span:last-child { margin-left: 4px; } }
.cmt { color: #306bd9; font-weight: 600; }
.sheet-head { padding: 20px 20px 8px; font-size: 16px; }
</style>
