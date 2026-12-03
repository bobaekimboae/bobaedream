<template>
  <v-container class="py-6" style="max-width: 1200px">
    <div class="d-flex flex-wrap align-center ga-3 mb-4">
      <div>
        <h1 class="page-title">인기글 지정</h1>
        <p class="muted">메인과 게시판의 운영자 추천·순위 고정 글을 정해요. 지정한 글은 자동 순위에서 빠져요.</p>
      </div>
      <v-spacer />
      <v-btn variant="text" @click="store.reset()">예시 데이터로 되돌리기</v-btn>
    </div>

    <v-alert v-if="store.role === 'manager'" type="info" variant="tonal" density="compact" class="mb-4">
      지금은 <strong>{{ store.boardName(store.managerBoard) }} 매니저</strong> 역할이에요. 내 게시판만 지정할 수 있고, 메인은 검토 요청만 보낼 수 있어요.
    </v-alert>

    <v-tabs v-model="tab" color="secondary" class="mb-4" show-arrows>
      <v-tab value="main">메인</v-tab>
      <v-tab value="board">게시판</v-tab>
      <v-tab value="requests">메인 요청 <span v-if="store.requests.length" class="cnt">{{ store.requests.length }}</span></v-tab>
      <v-tab value="rules">규칙</v-tab>
      <v-tab value="logs">기록</v-tab>
    </v-tabs>

    <v-window v-model="tab">
      <v-window-item value="main">
        <div class="d-flex ga-2 mb-3 flex-wrap">
          <v-btn variant="tonal" to="/preview/main">사용자 화면에서 보기</v-btn>
        </div>
        <SlotPanel placement="main" :board-code="null" mode="featured" :can-edit="isStaff" @removed="onRemove" />
        <SlotPanel placement="main" :board-code="null" mode="pinned" :can-edit="isStaff" @removed="onRemove" />
        <CandidateList placement="main" :board-code="null" @pick="(id) => pick(id, 'main')" />
      </v-window-item>

      <v-window-item value="board">
        <div class="pill-row mb-3" role="group" aria-label="게시판 고르기">
          <button v-for="b in visibleBoards" :key="b.code" type="button" class="pill" :aria-pressed="board === b.code" @click="board = b.code">{{ b.name }}</button>
        </div>
        <div class="d-flex ga-2 mb-3 flex-wrap">
          <v-btn variant="tonal" :to="`/preview/board/${board}`">사용자 화면에서 보기</v-btn>
        </div>
        <SlotPanel placement="board" :board-code="board" mode="pinned" :can-edit="canEditBoard" @removed="onRemove" />
        <SlotPanel placement="board" :board-code="board" mode="featured" :can-edit="canEditBoard" @removed="onRemove" />
        <CandidateList placement="board" :board-code="board" @pick="(id) => pick(id, 'board')" />
      </v-window-item>

      <v-window-item value="requests">
        <section class="admin-card">
          <p v-if="!store.requests.length" class="pa-5 muted">기다리는 요청이 없어요.</p>
          <div v-for="e in store.requests" :key="e.id" class="req-row">
            <div class="flex-grow-1" style="min-width: 0">
              <div class="d-flex align-center"><span class="badge req">메인 검토 중</span><strong class="ellipsis">{{ store.postById(e.postId)?.title }}</strong></div>
              <div class="muted small">{{ store.boardName(store.postById(e.postId)?.board ?? null) }} · 요청 {{ e.createdBy }} · {{ e.mode === 'featured' ? '운영자 추천' : '순위 고정' }} · {{ Math.round((e.endsAt - e.startsAt) / 3600000) }}시간</div>
            </div>
            <div v-if="isStaff" class="d-flex ga-2">
              <v-btn variant="text" color="error" @click="doReject(e.id)">반려</v-btn>
              <v-btn color="primary" @click="doApprove(e.id)">승인</v-btn>
            </div>
            <span v-else class="muted small">운영팀 검토 대기</span>
          </div>
        </section>
      </v-window-item>

      <v-window-item value="rules">
        <section class="admin-card pa-5">
          <h3 class="mb-3">지정 규칙</h3>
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
        </section>
      </v-window-item>

      <v-window-item value="logs">
        <section class="admin-card">
          <div v-for="l in store.logs" :key="l.id" class="log-row">
            <span class="muted num small time">{{ fmt(l.at) }}</span>
            <strong class="act">{{ l.action }}</strong>
            <span class="flex-grow-1">{{ l.detail }}</span>
            <span class="muted small">{{ l.actor }}</span>
          </div>
          <p v-if="!store.logs.length" class="pa-5 muted">기록이 없어요.</p>
        </section>
      </v-window-item>
    </v-window>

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
import { DEFAULT_HOURS, LIMITS, type Entry, type Placement } from '~/lib/featured'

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

const isStaff = computed(() => store.role === 'staff')
const visibleBoards = computed(() => (isStaff.value ? store.boards : store.boards.filter((b) => b.code === store.managerBoard)))
const canEditBoard = computed(() => isStaff.value || board.value === store.managerBoard)
const testPosts = computed(() => store.posts.filter((p) => [101, 104, 106].includes(p.id)))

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
function doReject(id: number) { store.reject(id); toast('반려하고 요청한 매니저에게 알렸어요') }
function hasReport(id: number) { return (store.postById(id)?.flags ?? []).includes('report') }
function toggleReport(id: number) { store.setFlag(id, 'report', !hasReport(id)); toast(hasReport(id) ? `#${id}에 신고를 넣었어요. 지정이 있으면 자동 해제돼요` : `#${id} 신고를 풀었어요`) }
function fmt(t: number) {
  const d = new Date(t)
  return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped lang="scss">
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
