<script setup lang="ts">
import { statusOf, BOARDS, LIMITS, PERIODS, MODE_LABEL, NO_MAIN_BOARDS, fmt, placeLabel, useFeatured, type Mode, type Placement } from '~/stores/featured'

// 인기글 지정 바텀시트: 관리자 화면(+ 인기글 지정)과 게시판 글 ⋯ 메뉴가 같이 쓴다
const props = defineProps<{ postId?: number | null }>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ done: [msg: string] }>()
const store = useFeatured()

const q = ref('')
const picked = ref<number | null>(null)
const toMain = ref(true)
const toBoard = ref(true)
const mode = ref<Mode>('featured')
const hours = ref(24)
const custom = ref(false)
const customDays = ref(14)
const later = ref(false)
const startAt = ref('')
const error = ref('')

watch(open, (v) => {
  if (!v) return
  picked.value = props.postId ?? null; q.value = ''; error.value = ''
  mode.value = 'featured'; hours.value = 24; custom.value = false; later.value = false
  const p = picked.value ? store.post(picked.value) : null
  toMain.value = !(p && NO_MAIN_BOARDS.includes(p.board)); toBoard.value = true
  const d = new Date(Date.now() + 86400_000); d.setMinutes(0, 0, 0)
  startAt.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
})

const taken = (id: number) => store.items.some((f) => f.postId === id && ['live', 'scheduled'].includes(statusOf(f, store.now)))
const results = computed(() => {
  const s = q.value.trim().replace(/\s/g, '')
  return store.posts.filter((p) => !s || String(p.id) === s || p.title.replace(/\s/g, '').includes(s)).slice(0, 6)
})
const post = computed(() => (picked.value ? store.post(picked.value) : undefined))
const mainBlocked = computed(() => !!post.value && NO_MAIN_BOARDS.includes(post.value.board))
const targets = computed(() => {
  const t: { placement: Placement; board: string | null }[] = []
  if (toMain.value && !mainBlocked.value) t.push({ placement: 'main', board: null })
  if (toBoard.value && post.value) t.push({ placement: 'board', board: post.value.board })
  return t
})
const realHours = computed(() => (custom.value ? Math.max(1, customDays.value) * 24 : hours.value))
const startIso = computed(() => (later.value && startAt.value ? new Date(startAt.value).toISOString() : new Date().toISOString()))
const endText = computed(() => fmt(new Date(new Date(startIso.value).getTime() + realHours.value * 3600_000).toISOString()))
const replaceNotes = computed(() => targets.value.map((t) => {
  const out = store.willReplace(t.placement, t.board, mode.value, startIso.value)
  return out ? `${placeLabel(t)} ${MODE_LABEL[mode.value]} ${LIMITS[t.placement][mode.value]}칸이 모두 찼어요. 지정하면 가장 먼저 끝나는 「${store.post(out.postId)?.title}」이(가) 내려갑니다.` : ''
}).filter(Boolean))
const canSubmit = computed(() => !!post.value && targets.value.length > 0)

function submit() {
  error.value = ''
  try {
    store.add({ postId: picked.value!, placements: targets.value, mode: mode.value, hours: realHours.value, startsAt: later.value ? startIso.value : undefined })
    open.value = false
    emit('done', later.value ? `예약했어요 · ${fmt(startIso.value)} 시작` : '인기글로 지정했어요')
  } catch (e) { error.value = (e as Error).message }
}
</script>

<template>
  <v-bottom-sheet v-model="open" inset max-width="480" scrollable>
    <v-card rounded="t-xl" style="max-height: calc(100dvh - 36px)">
      <div class="d-flex align-center px-5" style="height: 64px; border-bottom: 1px solid #E8E8E8">
        <div style="font-size: 20px; font-weight: 700">인기글 지정</div>
        <v-spacer />
        <v-btn icon="mdi-close" variant="text" aria-label="닫기" @click="open = false" />
      </div>
      <v-card-text class="px-5 pt-4" style="font-size: 15px">
        <template v-if="!props.postId">
          <div class="label">글 고르기</div>
          <v-text-field v-model="q" placeholder="글 번호 · 제목으로 찾기" prepend-inner-icon="mdi-magnify" variant="outlined" density="comfortable" hide-details rounded="lg" />
          <v-list density="compact" class="pa-0 mt-1">
            <v-list-item v-for="p in results" :key="p.id" :active="picked === p.id" :disabled="taken(p.id)" active-color="secondary" rounded="lg" @click="picked = p.id; toMain = !NO_MAIN_BOARDS.includes(p.board)">
              <v-list-item-title class="ellipsis2" style="white-space: normal; font-size: 15px">{{ p.title }}</v-list-item-title>
              <v-list-item-subtitle class="meta">#{{ p.id }} · {{ BOARDS[p.board] }} · 댓글 {{ p.comments }}<span v-if="taken(p.id)"> · 이미 인기글</span></v-list-item-subtitle>
              <template #append><v-icon v-if="picked === p.id" icon="mdi-check" /></template>
            </v-list-item>
          </v-list>
        </template>
        <div v-else-if="post" class="pa-3 mb-1" style="background: #F4F4F4; border-radius: 10px">
          <div style="font-weight: 600">{{ post.title }}</div><div class="meta">#{{ post.id }} · {{ BOARDS[post.board] }}</div>
        </div>

        <div class="label mt-4">어디에 보일까요</div>
        <v-checkbox v-model="toMain" :disabled="mainBlocked" label="커뮤니티 메인 · 오늘의 인기글" color="secondary" hide-details density="comfortable" />
        <div v-if="mainBlocked" class="sub ml-10">후방주의 게시판 글은 메인에 지정할 수 없어요</div>
        <v-checkbox v-model="toBoard" :label="`${post ? BOARDS[post.board] : '글이 있는'} 게시판 · 운영자 추천`" color="secondary" hide-details density="comfortable" />

        <div class="label mt-3">방식</div>
        <v-radio-group v-model="mode" color="secondary" hide-details density="comfortable">
          <v-radio value="featured"><template #label><div><b>운영자 추천</b><div class="sub">사진 카드로 맨 앞 · 메인 1칸 / 게시판 6칸</div></div></template></v-radio>
          <v-radio value="pinned"><template #label><div><b>순위 고정</b><div class="sub">자동 순위 목록 안에 「고정」 · 최대 2칸</div></div></template></v-radio>
        </v-radio-group>

        <div class="label mt-3">기간</div>
        <v-chip-group :model-value="custom ? 'c' : hours" mandatory selected-class="chip-on" @update:model-value="(v: any) => { if (v === 'c') custom = true; else { custom = false; hours = v } }">
          <v-chip v-for="p in PERIODS" :key="p.hours" :value="p.hours" variant="outlined">{{ p.label }}</v-chip>
          <v-chip value="c" variant="outlined">직접 설정</v-chip>
        </v-chip-group>
        <v-text-field v-if="custom" v-model.number="customDays" type="number" min="1" max="90" suffix="일" variant="outlined" density="compact" hide-details style="max-width: 140px" />
        <v-switch v-model="later" label="시작 시각 예약" color="secondary" hide-details density="compact" class="mt-1" />
        <v-text-field v-if="later" v-model="startAt" type="datetime-local" variant="outlined" density="compact" hide-details />
        <div class="sub mt-2">{{ endText }}에 자동으로 내려갑니다</div>

        <v-alert v-for="n in replaceNotes" :key="n" class="mt-3" density="compact" variant="tonal" color="grey-darken-2" icon="mdi-information-outline">{{ n }}</v-alert>
        <v-alert v-if="error" class="mt-3" density="compact" type="error" variant="tonal">{{ error }}</v-alert>
      </v-card-text>
      <div class="d-flex px-5 py-3" style="gap: 10px; border-top: 1px solid #E8E8E8">
        <v-btn variant="text" height="52" width="92" style="font-size: 16px; font-weight: 600" @click="open = false">취소</v-btn>
        <v-btn color="secondary" height="52" class="flex-grow-1" :disabled="!canSubmit" style="font-size: 16px; font-weight: 700" @click="submit">{{ later ? '예약하기' : '지정하기' }}</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<style scoped lang="scss">
.label { font-size: 14px; font-weight: 700; color: #4F5660; margin-bottom: 6px; }
:deep(.chip-on) { background: #222 !important; color: #fff !important; border-color: #222 !important; }
</style>
