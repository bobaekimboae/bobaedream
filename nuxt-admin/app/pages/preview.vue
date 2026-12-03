<script setup lang="ts">
import { BOARDS, NO_MAIN_BOARDS, statusOf, useFeatured } from '~/stores/featured'
const store = useFeatured()
const live = computed(() => store.slotItems('main', null).filter((f) => statusOf(f, store.now) === 'live'))
const featured = computed(() => live.value.filter((f) => f.mode === 'featured').map((f) => store.post(f.postId)!).filter(Boolean))
const pinned = computed(() => live.value.filter((f) => f.mode === 'pinned').map((f) => store.post(f.postId)!).filter(Boolean))
// 자동 순위: 추천·댓글·조회 점수 (임시 공식, 의장 확정 전)
const ranked = computed(() => {
  const skip = new Set([...featured.value, ...pinned.value].map((p) => p.id))
  return store.posts.filter((p) => !skip.has(p.id) && !NO_MAIN_BOARDS.includes(p.board))
    .sort((a, b) => (b.likes * 3 + b.comments * 2 + b.views / 100) - (a.likes * 3 + a.comments * 2 + a.views / 100)).slice(0, 10 - pinned.value.length)
})
const rows = computed(() => [...pinned.value.map((p) => ({ p, pin: true })), ...ranked.value.map((p) => ({ p, pin: false }))])
</script>
<template>
  <div class="pa-4">
    <div class="meta mb-2">사용자가 보는 커뮤니티 메인 「오늘의 인기글」 미리보기</div>
    <v-card rounded="lg" flat border class="pa-4">
      <div style="font-size: 18px; font-weight: 700" class="mb-3">오늘의 인기글</div>
      <div v-for="p in featured" :key="p.id" class="pa-3 mb-3" style="background: #F4F4F4; border-radius: 10px">
        <div class="meta mb-1">운영자 추천 · {{ BOARDS[p.board] }}</div>
        <div style="font-size: 16px; font-weight: 700" class="ellipsis2">{{ p.title }}</div>
      </div>
      <div v-for="(r, i) in rows" :key="r.p.id" class="d-flex align-start py-2" style="gap: 10px; border-top: 1px solid #EBEBEB">
        <div style="width: 20px; font-weight: 700">{{ i + 1 }}</div>
        <div class="flex-grow-1">
          <div class="ellipsis2" style="font-size: 15px"><v-chip v-if="r.pin" size="x-small" variant="outlined" class="mr-1">고정</v-chip>{{ r.p.title }}</div>
          <div class="meta">{{ BOARDS[r.p.board] }} · 댓글 {{ r.p.comments }}</div>
        </div>
      </div>
    </v-card>
  </div>
</template>
