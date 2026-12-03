<template>
  <v-container class="py-6" style="max-width: 1200px">
    <!-- 쇼피파이 Polaris 페이지 머리: 제목 · 설명 · 주 버튼 1개 + 보조 버튼 -->
    <div class="page-head mb-4">
      <div style="min-width: 0">
        <p class="crumb muted">커뮤니티</p>
        <h1 class="page-title">인기글 지정</h1>
        <p class="muted">메인과 게시판의 운영자 추천·순위 고정 글을 정해요. 지정한 글은 자동 순위에서 빠져요.</p>
      </div>
      <div class="d-flex ga-2 align-center flex-wrap">
        <v-btn variant="outlined" :to="previewTo">사용자 화면 보기</v-btn>
        <v-btn variant="outlined" @click="rulesOpen = true">규칙</v-btn>
        <v-menu location="bottom end">
          <template #activator="{ props: p }"><v-btn v-bind="p" icon variant="text" aria-label="더보기"><v-icon :icon="mdiDotsHorizontal" /></v-btn></template>
          <v-list density="compact"><v-list-item title="예시 데이터로 되돌리기" @click="store.reset()" /></v-list>
        </v-menu>
        <v-btn color="primary" :prepend-icon="mdiPlus" @click="focusCandidates">글 지정</v-btn>
      </div>
    </div>

    <!-- 한눈에: 칸 사용량 · 곧 끝남 · 검토 대기 -->
    <div class="stats mb-4">
      <button type="button" class="stat" @click="tab = 'main'"><span class="muted small">메인 칸</span><strong class="num">{{ mainUsed }} / {{ LIMITS.main.featured + LIMITS.main.pinned }}</strong></button>
      <button type="button" class="stat" @click="tab = 'board'"><span class="muted small">게시판 지정</span><strong class="num">{{ boardLive }}</strong></button>
      <div class="stat"><span class="muted small">24시간 안에 끝남</span><strong class="num" :class="{ warn: endingSoon > 0 }">{{ endingSoon }}</strong></div>
      <button type="button" class="stat" @click="tab = 'requests'"><span class="muted small">메인 검토 대기</span><strong class="num" :class="{ warn: store.requests.length > 0 }">{{ store.requests.length }}</strong></button>
    </div>

    <v-alert v-if="store.role === 'manager'" type="info" variant="tonal" density="compact" class="mb-4">
      지금은 <strong>{{ store.boardName(store.managerBoard) }} 매니저</strong> 역할이에요. 내 게시판만 지정할 수 있고, 메인은 검토 요청만 보낼 수 있어요.
    </v-alert>

    <v-tabs v-model="tab" color="secondary" class="mb-4" show-arrows>
      <v-tab value="main">메인</v-tab>
      <v-tab value="board">게시판</v-tab>
      <v-tab value="requests">검토 대기 <span v-if="store.requests.length" class="cnt">{{ store.requests.length }}</span></v-tab>
      <v-tab value="logs">기록</v-tab>
    </v-tabs>

    <v-window v-model="tab">
      <v-window-item value="main">
        <SlotPanel placement="main" :board-code="null" mode="featured" :can-edit="isStaff" @removed="onRemove" />
        <SlotPanel placement="main" :board-code="null" mode="pinned" :can-edit="isStaff" @removed="onRemove" />
        <CandidateList id="candidates-main" placement="main" :board-code="null" @pick="(id) => pick(id, 'main')" />
      </v-window-item>

      <v-window-item value="board">
        <div class="pill-row mb-3" role="group" aria-label="게시판 고르기">
          <button v-for="b in visibleBoards" :key="b.code" type="button" class="pill" :aria-pressed="board === b.code" @click="board = b.code">{{ b.name }}</button>
        </div>
        <SlotPanel placement="board" :board-code="board" mode="pinned" :can-edit="canEditBoard" @removed="onRemove" />
        <SlotPanel placement="board" :board-code="board" mode="featured" :can-edit="canEditBoard" @removed="onRemove" />
        <CandidateList id="candidates-board" placement="board" :board-code="board" @pick="(id) => pick(id, 'board')" />
      </v-window-item>

      <v-window-item value="requests">
        <!-- 검토 대기열(레딧 모드 큐 · 디스코스 리뷰 큐처럼 한 건씩 카드로, 반려는 이유를 남긴다) -->
        <section v-if="!store.requests.length" class="admin-card empty-big">
          <strong>기다리는 요청이 없어요</strong>
          <span class="muted small">게시판 매니저가 메인 인기글로 올려 달라고 하면 여기 쌓여요.</span>
        </section>
        <section v-for="e in store.requests" :key="e.id" class="admin-card req-card mb-3">
          <div class="d-flex align-center flex-wrap ga-2 mb-1">
            <span class="badge req">메인 검토 중</span>
            <span :class="['badge', e.mode === 'pinned' ? 'pin' : 'rec']">{{ e.mode === 'featured' ? '운영자 추천' : '순위 고정' }}</span>
            <span class="muted small">{{ e.createdBy }} 요청 · {{ fmt(e.createdAt) }}</span>
          </div>
          <strong class="req-title">{{ e.displayTitle || store.postById(e.postId)?.title }}</strong>
          <p class="muted small mt-1">
            {{ store.boardName(store.postById(e.postId)?.board ?? null) }} · 추천 {{ store.postById(e.postId)?.like }} · 댓글 {{ store.postById(e.postId)?.cmt }} ·
            {{ Math.round((e.endsAt - e.startsAt) / 3600000) }}시간 노출 요청
          </p>
          <p v-if="dropFor(e)" class="drop-note small">승인하면 메인 칸이 꽉 차 「{{ store.postById(dropFor(e)!.postId)?.title }}」가 내려가요.</p>
          <div v-if="isStaff" class="req-acts">
            <v-text-field v-model="rejectReason[e.id]" placeholder="반려 이유(선택) — 매니저에게 보내져요" density="compact" class="flex-grow-1" aria-label="반려 이유" />
            <v-btn variant="outlined" color="error" @click="doReject(e.id)">반려</v-btn>
            <v-btn color="primary" @click="doApprove(e.id)">승인</v-btn>
          </div>
          <p v-else class="muted small mt-2">운영팀 검토를 기다리는 중이에요.</p>
        </section>
      </v-window-item>

      <v-window-item value="logs">
        <!-- 기록 = 타임라인(누가 · 언제 · 무엇을). 자동 처리도 함께 -->
        <div class="pill-row mb-3" role="group" aria-label="기록 거르기">
          <button v-for="f in logFilters" :key="f" type="button" class="pill" :aria-pressed="logFilter === f" @click="logFilter = f">{{ f }}</button>
        </div>
        <section class="admin-card">
          <ol class="timeline">
            <li v-for="l in logs" :key="l.id">
              <span class="dot" :class="logTone(l.action)" />
              <div class="flex-grow-1" style="min-width: 0">
                <div><strong>{{ l.action }}</strong> <span class="muted small">· {{ l.actor }}</span></div>
                <div class="small">{{ l.detail }}</div>
              </div>
              <span class="muted num small">{{ fmt(l.at) }}</span>
            </li>
          </ol>
          <p v-if="!logs.length" class="pa-5 muted">기록이 없어요.</p>
        </section>
      </v-window-item>
    </v-window>

    <v-navigation-drawer v-model="rulesOpen" location="right" temporary width="420" role="dialog" aria-modal="true" aria-labelledby="rules-title" @keydown.esc="rulesOpen = false">
      <div class="d-flex align-center justify-space-between px-5" style="height: 64px">
        <strong id="rules-title" style="font-size: 18px">지정 규칙</strong>
        <v-btn ref="rulesClose" icon variant="text" aria-label="닫기" @click="rulesOpen = false"><v-icon :icon="mdiClose" /></v-btn>
      </div>
      <v-divider />
      <div class="pa-5">
          
          <table class="rules">
            <thead><tr><th>위치</th><th>운영자 추천</th><th>순위 고정</th><th>기본 기간</th></tr></thead>
            <tbody>
              <tr><td>커뮤니티 메인</td><td>{{ LIMITS.main.featured }}칸</td><td>{{ LIMITS.main.pinned }}칸</td><td>{{ DEFAULT_HOURS.main }}시간</td></tr>
              <tr><td>게시판</td><td>{{ LIMITS.board.featured }}칸</td><td>{{ LIMITS.board.pinned }}칸</td><td>{{ DEFAULT_HOURS.board / 24 }}일</td></tr>
            </tbody>
          </table>
          <ul class="mt-4 rule-list">
            <li>기간은 꼭 정하고, 끝나면 자동으로 내려가요. 시작 시각 예약도 돼요.</li>
            <li>칸이 꽉 차면 가장 먼저 지정한 글이 내려가요. 지정하기 전에 미리 알려 줘요.</li>
            <li>신고 처리 중 · 블라인드 · 삭제된 글은 지정할 수 없고, 지정 중에 그렇게 되면 자동 해제 후 지정한 사람에게 알려요.</li>
            <li>성인·후방주의 글은 메인에 올릴 수 없어요. 정치 글은 메인 자동 순위에서 빠지지만 운영팀은 지정할 수 있어요.</li>
            <li>게시판 매니저는 자기 게시판만 지정하고, 메인은 검토 요청만 보내요.</li>
            <li>게시판 목록 순서: 공지 → 순위 고정 → 일반 글.</li>
          </ul>
          <h3 class="mt-6 mb-2">시험: 신고 처리</h3>
          <p class="muted small mb-3">글에 신고가 들어오면 지정이 자동으로 빠지는지 확인해요.</p>
          <div class="d-flex flex-wrap ga-2">
            <v-btn v-for="p in testPosts" :key="p.id" variant="outlined" size="small" @click="toggleReport(p.id)">
              #{{ p.id }} {{ hasReport(p.id) ? '신고 해제' : '신고 넣기' }}
            </v-btn>
          </div>

      </div>
    </v-navigation-drawer>

    <DesignateDialog v-model="dialog" :post-id="pickId" :default-placement="pickPlacement" @done="toast" />
    <v-snackbar v-model="snack" :timeout="5000" color="secondary">
      {{ snackText }}
      <template #actions>
        <v-btn v-if="undoEntry" variant="text" color="white" @click="undo">되돌리기</v-btn>
      </template>
    </v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
import { mdiClose, mdiDotsHorizontal, mdiPlus } from '@mdi/js'
import { DEFAULT_HOURS, HOUR, LIMITS, willDrop, type Entry, type Placement } from '~/lib/featured'

const store = useFeaturedStore()
const route = useRoute()
const tab = ref(String(route.query.tab ?? 'main'))
const board = ref(String(route.query.board ?? 'blackbox'))
const dialog = ref(false)
const pickId = ref<number | null>(null)
const pickPlacement = ref<Placement>('board')
const snack = ref(false)
const snackText = ref('')
const undoEntry = ref<Entry | null>(null)

const rulesOpen = ref(false)
const rulesClose = ref<{ $el: HTMLElement } | null>(null)
let rulesOpener: HTMLElement | null = null
function onRulesKey(ev: KeyboardEvent) { if (ev.key === 'Escape') rulesOpen.value = false }
watch(rulesOpen, (open) => {
  if (open) {
    rulesOpener = document.activeElement as HTMLElement | null
    window.addEventListener('keydown', onRulesKey)
    nextTick(() => setTimeout(() => rulesClose.value?.$el?.focus({ preventScroll: true }), 50))
  } else {
    window.removeEventListener('keydown', onRulesKey)
    rulesOpener?.focus({ preventScroll: true })
  }
})
onBeforeUnmount(() => window.removeEventListener('keydown', onRulesKey))
const rejectReason = reactive<Record<number, string>>({})
const logFilter = ref('전체')
const logFilters = ['전체', '지정', '해제', '순서 변경', '자동']
const logs = computed(() => store.logs.filter((l) => logFilter.value === '전체'
  || (logFilter.value === '자동' ? /자동/.test(l.action + l.detail) : l.action.includes(logFilter.value))))
const live = computed(() => store.entries.filter((e) => ['live', 'scheduled'].includes(store.statusOf(e))))
const mainUsed = computed(() => live.value.filter((e) => e.placement === 'main').length)
const boardLive = computed(() => live.value.filter((e) => e.placement === 'board').length)
const endingSoon = computed(() => live.value.filter((e) => store.statusOf(e) === 'live' && e.endsAt - store.now < 24 * HOUR).length)
const previewTo = computed(() => (tab.value === 'board' ? `/preview/board/${board.value}` : '/preview/main'))
function focusCandidates() {
  if (!['main', 'board'].includes(tab.value)) tab.value = 'main'
  nextTick(() => {
    const el = document.getElementById(`candidates-${tab.value}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el?.querySelector('input')?.focus({ preventScroll: true })
  })
}
function dropFor(e: Entry) { return willDrop(store.entries, { placement: 'main', boardCode: null, mode: e.mode }, store.now) }
function logTone(a: string) { return /해제|반려/.test(a) ? 'red' : /자동/.test(a) ? 'gray' : /요청/.test(a) ? 'amber' : 'blue' }
const isStaff = computed(() => store.role === 'staff')
const visibleBoards = computed(() => (isStaff.value ? store.boards : store.boards.filter((b) => b.code === store.managerBoard)))
const canEditBoard = computed(() => isStaff.value || board.value === store.managerBoard)
const testPosts = computed(() => {
  const ids = [...new Set([...live.value.map((e) => e.postId), 101, 104, 106])].slice(0, 8)
  return ids.map((id) => store.postById(id)).filter((p): p is NonNullable<typeof p> => !!p)
})

watch(() => store.role, () => { if (!isStaff.value) board.value = store.managerBoard })

function pick(id: number, placement: Placement) { pickId.value = id; pickPlacement.value = placement; dialog.value = true }
function toast(msg: string, entry: Entry | null = null) { snackText.value = msg; undoEntry.value = entry; snack.value = true }
function onRemove(id: number) {
  const before = store.entries.find((e) => e.id === id)
  if (!before) return
  const copy = { ...before }
  store.remove(id)
  toast('지정을 해제했어요', copy)
}
function undo() { if (undoEntry.value) store.restore(undoEntry.value); undoEntry.value = null; snack.value = false }
function doApprove(id: number) {
  const r = store.approve(id)
  toast(r.ok ? `승인했어요${'dropped' in r && r.dropped ? ' · 오래된 글 1개가 내려갔어요' : ''}` : (r.error ?? '승인하지 못했어요'))
}
function doReject(id: number) {
  const why = (rejectReason[id] ?? '').trim()
  store.reject(id, why)
  toast('반려하고 요청한 매니저에게 알렸어요')
}
function hasReport(id: number) { return (store.postById(id)?.flags ?? []).includes('report') }
function toggleReport(id: number) { store.setFlag(id, 'report', !hasReport(id)); toast(hasReport(id) ? `#${id}에 신고를 넣었어요. 지정이 있으면 자동 해제돼요` : `#${id} 신고를 풀었어요`) }
function fmt(t: number) {
  const d = new Date(t)
  return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped lang="scss">
.page-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
.crumb { font-size: 13px; margin: 0 0 2px; }
.stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.stat { text-align: left; border: 1px solid #e4e7ec; border-radius: 12px; background: #fff; padding: 12px 16px; display: flex; flex-direction: column; gap: 2px; cursor: pointer; font: inherit; color: inherit; }
div.stat { cursor: default; }
.stat strong { font-size: 22px; line-height: 30px; }
.stat strong.warn { color: #8a5300; }
@media (max-width: 700px) { .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.empty-big { padding: 40px 20px; text-align: center; strong { display: block; font-size: 16px; margin-bottom: 4px; } }
.req-card { padding: 16px 20px; }
.req-title { font-size: 16px; display: block; }
.drop-note { background: #fff6e5; color: #8a5300; border-radius: 8px; padding: 8px 12px; margin: 8px 0 0; }
.req-acts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
.timeline { list-style: none; margin: 0; padding: 8px 0; li { display: flex; gap: 12px; align-items: flex-start; padding: 10px 20px; position: relative; } }
.dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 6px; flex-shrink: 0; background: #306bd9; &.red { background: #d93025; } &.gray { background: #b0b0b0; } &.amber { background: #e09a1a; } }
.page-title { font-size: 24px; line-height: 32px; font-weight: 700; margin: 0; }
.cnt { margin-left: 6px; min-width: 20px; height: 20px; border-radius: 10px; background: #222; color: #fff; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; padding: 0 6px; }
.small { font-size: 13px; }
.req-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 20px; border-top: 1px solid #f0f1f2; &:first-child { border-top: 0; } }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rules { border-collapse: collapse; width: 100%; max-width: 560px; th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #f0f1f2; } th { font-size: 13px; color: #595959; } }
.rule-list { padding-left: 18px; line-height: 26px; }
.log-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; padding: 10px 20px; border-top: 1px solid #f0f1f2; &:first-child { border-top: 0; } }
.time { width: 84px; }
.act { width: 72px; }
</style>
