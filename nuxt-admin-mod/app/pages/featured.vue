<script setup lang="ts">
import { BOARDS, LIMITS, MODE_LABEL, STATUS_LABEL, fmt, statusOf, useFeatured, type Placement } from '~/stores/featured'
import { useModeration } from '~/stores/moderation'
const store = useFeatured()
const mod = useModeration()
const pickPost = ref<number | null>(null)
// 자동 후보: 추천·시간 기준을 넘은 글(디시 개념글처럼 자동으로 올리고, 메인 지정은 운영자가 판단)
const candidates = computed(() => store.posts.filter((p) => p.likes >= mod.rules.hotLikes
  && Date.now() - new Date(p.createdAt).getTime() <= mod.rules.hotHours * 3600_000
  && p.board !== 'adult'
  && !store.items.some((f) => f.postId === p.id && ['live', 'scheduled'].includes(statusOf(f, store.now)))))
const place = ref<Placement>('main')
const board = ref('free')
const sheet = ref(false)
const snack = ref('')
const extendFor = ref<number | null>(null)
const boardOpts = Object.entries(BOARDS).map(([value, title]) => ({ value, title }))
const b = computed(() => (place.value === 'main' ? null : board.value))
const list = computed(() => store.slotItems(place.value, b.value).filter((f) => statusOf(f, store.now) !== 'ended' && statusOf(f, store.now) !== 'removed'))
function act(fn: () => void, msg: string) { fn(); snack.value = msg }
</script>

<template>
  <div class="pa-4">
    <v-btn-toggle v-model="place" mandatory divided class="w-100 mb-3" variant="outlined" rounded="lg" selected-class="chip-on">
      <v-btn value="main" class="flex-grow-1">커뮤니티 메인</v-btn>
      <v-btn value="board" class="flex-grow-1">게시판별</v-btn>
    </v-btn-toggle>
    <v-select v-if="place === 'board'" v-model="board" :items="boardOpts" label="게시판" variant="outlined" density="comfortable" hide-details class="mb-3" rounded="lg" />

    <div class="meta mb-3">{{ (['featured','pinned'] as const).map((m) => `${MODE_LABEL[m]} ${store.used(place, b, m)}/${LIMITS[place][m]}칸`).join(' · ') }}</div>
    <div v-if="!list.length" class="text-center pa-8 sub">지정된 인기글이 없어요</div>
    <v-card v-for="(f, i) in list" :key="f.id" class="mb-2 pa-3" rounded="lg" flat border>
      <div class="meta">{{ STATUS_LABEL[statusOf(f, store.now)] }} · {{ MODE_LABEL[f.mode] }} {{ f.position }}번 · {{ BOARDS[store.post(f.postId)?.board ?? ''] }}</div>
      <div class="ellipsis2 mt-1" style="font-size: 16px; font-weight: 600">{{ store.post(f.postId)?.title }}</div>
      <div class="meta mt-1">{{ fmt(f.startsAt) }} ~ {{ fmt(f.endsAt) }} · {{ f.createdBy }}</div>
      <div class="d-flex align-center mt-2" style="gap: 8px">
        <v-btn size="small" variant="outlined" color="error" @click="act(() => store.remove(f.id), '인기글에서 내렸어요')">내리기</v-btn>
        <v-spacer />
        <v-menu>
          <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-horizontal" size="small" variant="text" aria-label="더 많은 설정" /></template>
          <v-list density="compact">
            <v-list-item v-for="h in [24, 72, 168]" :key="h" :title="h === 24 ? '기간 +24시간' : `기간 +${h/24}일`" @click="act(() => store.extend(f.id, h), '기간을 늘렸어요')" />
            <v-list-item :disabled="i === 0 || list[i-1]?.mode !== f.mode" title="위로 올리기" @click="act(() => store.move(f.id, -1), '순서를 바꿨어요')" />
            <v-list-item :disabled="list[i+1]?.mode !== f.mode" title="아래로 내리기" @click="act(() => store.move(f.id, 1), '순서를 바꿨어요')" />
          </v-list>
        </v-menu>
      </div>
    </v-card>

    <div class="d-flex align-center mt-5 mb-2"><div class="label-h">자동 후보</div><v-spacer /><span class="meta">추천 {{ mod.rules.hotLikes }} 이상 · {{ mod.rules.hotHours }}시간 안</span></div>
    <v-card rounded="lg" flat border>
      <div v-if="!candidates.length" class="pa-4 sub">기준을 넘은 글이 없어요</div>
      <div v-for="(p, i) in candidates" :key="p.id" class="d-flex align-center px-3 py-2" :style="i ? 'border-top:1px solid #EBEBEB' : ''">
        <div class="flex-grow-1" style="min-width: 0">
          <div class="ellipsis2" style="font-size: 15px">{{ p.title }}</div>
          <div class="meta">{{ BOARDS[p.board] }} · 추천 {{ p.likes }} · 댓글 {{ p.comments }}</div>
        </div>
        <v-btn size="small" variant="outlined" class="ml-2" :disabled="!mod.can('featured', p.board)" @click="pickPost = p.id; sheet = true">지정</v-btn>
      </div>
    </v-card>

    <v-btn color="primary" size="large" block height="52" rounded="lg" class="mt-4" prepend-icon="mdi-plus" style="font-weight: 700" :disabled="!mod.can('featured')" @click="pickPost = null; sheet = true">인기글 지정</v-btn>
    <FeatureSheet v-model="sheet" :post-id="pickPost" @done="(m) => (snack = m)" />
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2200" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>:deep(.chip-on){background:#222!important;color:#fff!important}.label-h{font-size:14px;font-weight:700;color:#4F5660}</style>
