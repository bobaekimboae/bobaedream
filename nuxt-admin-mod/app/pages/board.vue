<script setup lang="ts">
import { BOARDS, statusOf, useFeatured } from '~/stores/featured'
const store = useFeatured()
const board = ref('free')
const sheet = ref(false); const pick = ref<number | null>(null); const snack = ref('')
const posts = computed(() => store.posts.filter((p) => p.board === board.value))
const live = (id: number) => store.items.some((f) => f.postId === id && statusOf(f, store.now) === 'live')
</script>
<template>
  <div>
    <v-chip-group v-model="board" mandatory selected-class="chip-on" class="px-4 pt-3 bg-white">
      <v-chip v-for="(t, k) in BOARDS" :key="k" :value="k" variant="outlined">{{ t }}</v-chip>
    </v-chip-group>
    <div class="px-4 py-2 meta">게시판 화면에서 글 오른쪽 ⋯ 를 누르면 바로 지정할 수 있어요 (운영자만 보임)</div>
    <v-list class="pa-0" bg-color="white">
      <template v-for="p in posts" :key="p.id">
        <v-list-item class="py-3">
          <v-list-item-title class="ellipsis2" style="white-space: normal; font-size: 16px">
            <v-chip v-if="live(p.id)" size="x-small" color="secondary" variant="flat" class="mr-1">인기글</v-chip>{{ p.title }}
          </v-list-item-title>
          <v-list-item-subtitle class="meta mt-1">조회 {{ p.views.toLocaleString() }} · 댓글 {{ p.comments }} · 추천 {{ p.likes }}</v-list-item-subtitle>
          <template #append>
            <v-menu><template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" aria-label="더보기" /></template>
              <v-list density="compact"><v-list-item prepend-icon="mdi-star-outline" title="인기글 지정" @click="pick = p.id; sheet = true" /></v-list>
            </v-menu>
          </template>
        </v-list-item>
        <v-divider />
      </template>
    </v-list>
    <div v-if="!posts.length" class="text-center pa-8 sub">이 게시판에 글이 없어요</div>
    <FeatureSheet v-model="sheet" :post-id="pick" @done="(m) => (snack = m)" />
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2200" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>:deep(.chip-on){background:#222!important;color:#fff!important}</style>
