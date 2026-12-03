<template>
  <section class="admin-card pa-0">
    <header class="sec-head">
      <h3>후보 글</h3>
      <div class="d-flex ga-2 flex-wrap align-center">
        <v-text-field v-model="q" :prepend-inner-icon="mdiMagnify" placeholder="제목·글쓴이 검색" density="compact" style="min-width: 200px" aria-label="후보 검색" />
        <div class="pill-row" role="group" aria-label="정렬">
          <button type="button" class="pill" :aria-pressed="sort === 'score'" @click="sort = 'score'">점수순</button>
          <button type="button" class="pill" :aria-pressed="sort === 'recent'" @click="sort = 'recent'">최신순</button>
        </div>
      </div>
    </header>
    <!-- 쇼피파이 Polaris 목록 표: 상태별 거르기(개수) → 표 → 빈 상태 안내 -->
    <div class="pill-row px-5 pb-3" role="group" aria-label="상태로 거르기">
      <button v-for="f in filters" :key="f.key" type="button" class="pill" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }} <span class="num fcnt">{{ f.count }}</span></button>
    </div>
    <p class="muted small px-5 pb-2">점수 = 추천×3 + 댓글×2 + 조회÷100, 24시간마다 절반. 자동 순위는 추천 20 이상 · 72시간 이내 글만 들어가요.</p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>제목</th><th class="r">추천</th><th class="r">댓글</th><th class="r">점수</th><th class="r" /></tr>
        </thead>
        <tbody>
          <tr v-for="p in rows" :key="p.id">
            <td>
              <div class="t">
                <span v-if="reason(p)" class="badge warn">{{ reason(p) }}</span>
                <span v-else-if="isUsed(p.id)" class="badge rec">지정됨</span>
                <span class="title">{{ p.title }}</span>
              </div>
              <div class="muted small">{{ store.boardName(p.board) }} · {{ p.author }} · {{ p.hoursAgo }}시간 전</div>
            </td>
            <td class="r num">{{ p.like }}</td>
            <td class="r num">{{ p.cmt }}</td>
            <td class="r num"><strong>{{ score(p) }}</strong></td>
            <td class="r">
              <v-btn size="small" color="primary" variant="flat" :disabled="!!reason(p) || isUsed(p.id)" @click="$emit('pick', p.id)">{{ placement === 'main' && store.role === 'manager' ? '요청' : '지정' }}</v-btn>
            </td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="5" class="empty">
              <strong>{{ q ? `「${q}」에 맞는 글이 없어요` : '이 조건의 글이 없어요' }}</strong>
              <span class="muted small">검색어를 지우거나 다른 상태를 골라 보세요.</span>
              <v-btn variant="text" size="small" @click="q = ''; filter = 'all'">조건 지우기</v-btn>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { mdiMagnify } from '@mdi/js'
import { blockReason, effectiveStatus, score, type Placement, type Post } from '~/lib/featured'

const props = defineProps<{ placement: Placement; boardCode: string | null }>()
defineEmits<{ pick: [postId: number] }>()
const store = useFeaturedStore()
const q = ref('')
const sort = ref<'score' | 'recent'>('score')
const filter = ref<'all' | 'ok' | 'used' | 'blocked'>('ok')

const base = computed(() => store.posts.filter((p) => (props.placement === 'main' ? true : p.board === props.boardCode)))
const kind = (p: Post) => (reason(p) ? 'blocked' : isUsed(p.id) ? 'used' : 'ok')
const filters = computed(() => [
  { key: 'ok' as const, label: '지정 가능', count: base.value.filter((p) => kind(p) === 'ok').length },
  { key: 'used' as const, label: '지정됨', count: base.value.filter((p) => kind(p) === 'used').length },
  { key: 'blocked' as const, label: '지정 불가', count: base.value.filter((p) => kind(p) === 'blocked').length },
  { key: 'all' as const, label: '전체', count: base.value.length },
])
const rows = computed(() => {
  const k = q.value.trim().replace(/\s/g, '').toLowerCase()
  return base.value
    .filter((p) => filter.value === 'all' || kind(p) === filter.value)
    .filter((p) => !k || `${p.title}${p.author}`.replace(/\s/g, '').toLowerCase().includes(k))
    .sort((a, b) => (sort.value === 'score' ? score(b) - score(a) : a.hoursAgo - b.hoursAgo))
})
function reason(p: Post) { return blockReason(p, props.placement) }
function isUsed(id: number) {
  return store.entries.some((e) => e.postId === id && e.placement === props.placement && e.boardCode === (props.placement === 'main' ? null : props.boardCode)
    && ['live', 'scheduled', 'requested'].includes(effectiveStatus(e, store.now)))
}
</script>

<style scoped lang="scss">
.sec-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px 8px; h3 { font-size: 16px; font-weight: 700; margin: 0; } }
.small { font-size: 13px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; min-width: 640px; }
th { font-size: 13px; font-weight: 600; color: #595959; text-align: left; padding: 10px 12px; background: #fafafa; }
td { padding: 10px 12px; border-top: 1px solid #f0f1f2; vertical-align: middle; }
th:first-child, td:first-child { padding-left: 20px; }
.r { text-align: right; }
.t { display: flex; align-items: center; min-width: 0; }
@media (max-width: 600px) {
  table { min-width: 0; table-layout: fixed; }
  th:nth-child(4), td:nth-child(4) { width: 56px; }
  th:nth-child(5), td:nth-child(5) { width: 64px; }
  td:first-child .muted { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  th:nth-child(2), td:nth-child(2), th:nth-child(3), td:nth-child(3) { display: none; }
  .title { max-width: 100%; }
  td { padding: 10px 8px; }
}
.fcnt { margin-left: 4px; opacity: 0.7; }
.empty { padding: 32px 20px !important; text-align: center; strong { display: block; font-size: 15px; margin-bottom: 4px; } span { display: block; margin-bottom: 8px; } }
.title { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 460px; }
</style>
