<template>
  <v-dialog v-model="open" max-width="480" :fullscreen="mobile" scrollable>
    <v-card rounded="lg">
      <div class="head">
        <h2 id="dlg-title">인기글 지정</h2>
        <v-btn icon variant="text" width="44" height="44" aria-label="닫기" @click="open = false"><v-icon :icon="mdiClose" size="20" /></v-btn>
      </div>
      <v-divider />
      <v-card-text v-if="post" class="body">
        <p class="target"><span class="muted">{{ store.boardName(post.board) }}</span><br><strong>{{ post.title }}</strong></p>
        <v-alert v-if="blocked" type="error" variant="tonal" density="compact" class="mb-4">{{ blocked }} — 지정할 수 없어요</v-alert>

        <div class="label">어디에</div>
        <div class="pill-row mb-4" role="group" aria-label="노출 위치">
          <button type="button" class="pill" :aria-pressed="placement === 'board'" @click="placement = 'board'">{{ store.boardName(post.board) }}</button>
          <button type="button" class="pill" :aria-pressed="placement === 'main'" @click="placement = 'main'">커뮤니티 메인</button>
        </div>
        <v-alert v-if="managerMain" type="info" variant="tonal" density="compact" class="mb-4">게시판 매니저는 메인에 바로 올릴 수 없어요. 운영팀 검토 요청으로 보내져 「메인 검토 중」으로 표시돼요.</v-alert>

        <div class="label">방식</div>
        <div class="pill-row mb-1" role="group" aria-label="지정 방식">
          <button type="button" class="pill" :aria-pressed="mode === 'featured'" @click="mode = 'featured'">운영자 추천 · 카드</button>
          <button type="button" class="pill" :aria-pressed="mode === 'pinned'" @click="mode = 'pinned'">순위 고정 · 「인기」</button>
        </div>
        <p class="hint mb-4">칸 {{ used }} / {{ limit }} 사용 중</p>

        <div class="label">기간</div>
        <div class="pill-row mb-4" role="group" aria-label="기간">
          <button v-for="h in hourChoices" :key="h" type="button" class="pill" :aria-pressed="hours === h" @click="hours = h">{{ h < 48 ? `${h}시간` : `${h / 24}일` }}</button>
        </div>
        <p class="hint end-at">{{ endText }}</p>
        <v-switch v-model="scheduled" color="primary" label="시작 시각 예약" hide-details density="compact" />
        <v-text-field v-if="scheduled" v-model="startLocal" type="datetime-local" label="시작" class="mb-3" :min="minStart" :error-messages="startError ? [startError] : []" />

        <v-text-field v-model="displayTitle" label="표시 제목(선택)" :counter="40" maxlength="40" placeholder="비우면 원래 제목" class="mb-2" />
        <v-checkbox v-model="notifyAuthor" label="글쓴이에게 알림 보내기" hide-details density="compact" />

        <v-alert v-if="drop" type="warning" variant="tonal" density="compact" class="mt-3">칸이 꽉 찼어요. 지정하면 가장 먼저 올린 「{{ store.postById(drop.postId)?.title }}」가 내려가요.</v-alert>
        <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mt-3">{{ error }}</v-alert>
      </v-card-text>
      <v-divider />
      <div class="foot">
        <button type="button" class="reset" @click="resetForm">초기화</button>
        <v-btn color="primary" class="flex-grow-1 apply" :height="mobile ? 52 : 48" rounded="lg" :disabled="!!blocked || !!startError" @click="submit">{{ managerMain ? '메인 검토 요청' : '지정하기' }}</v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiClose } from '@mdi/js'
import { useDisplay } from 'vuetify'
import { blockReason, DEFAULT_HOURS, LIMITS, activeInSlot, type Mode, type Placement } from '~/lib/featured'

const props = defineProps<{ postId: number | null; defaultPlacement?: Placement }>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ done: [message: string] }>()

const store = useFeaturedStore()
const { smAndDown } = useDisplay()
const mobile = computed(() => smAndDown.value)

const placement = ref<Placement>('board')
const mode = ref<Mode>('featured')
const hours = ref(72)
const scheduled = ref(false)
const startLocal = ref('')
const displayTitle = ref('')
const notifyAuthor = ref(true)
const error = ref('')

const post = computed(() => (props.postId ? store.postById(props.postId) : undefined))
const blocked = computed(() => (post.value ? blockReason(post.value, placement.value) : null))
const managerMain = computed(() => store.role === 'manager' && placement.value === 'main')
const hourChoices = computed(() => (placement.value === 'main' ? [12, 24, 48, 72] : [24, 72, 168]))
const slot = computed(() => ({ placement: placement.value, boardCode: placement.value === 'main' ? null : post.value?.board ?? null, mode: mode.value }))
const limit = computed(() => LIMITS[placement.value][mode.value])
const used = computed(() => activeInSlot(store.entries, slot.value, store.now).length)
const drop = computed(() => (post.value ? store.preview({ postId: post.value.id, placement: placement.value, boardCode: slot.value.boardCode, mode: mode.value, hours: hours.value }) : null))

const pad = (n: number) => String(n).padStart(2, '0')
const minStart = computed(() => { const d = new Date(store.now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` })
const startError = computed(() => {
  if (!scheduled.value) return ''
  if (!startLocal.value) return '시작 시각을 골라 주세요'
  if (new Date(startLocal.value).getTime() <= Date.now()) return '지금보다 뒤의 시각을 골라 주세요'
  return ''
})
const endText = computed(() => {
  if (scheduled.value && !startLocal.value) return '시작 시각을 고르면 끝나는 시각을 알려 드려요'
  const start = scheduled.value && startLocal.value ? new Date(startLocal.value).getTime() : store.now
  const d = new Date(start + hours.value * 3_600_000)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}에 자동으로 내려가요`
})

function resetForm() {
  placement.value = props.defaultPlacement ?? 'board'
  mode.value = 'featured'
  hours.value = DEFAULT_HOURS[placement.value]
  scheduled.value = false
  startLocal.value = ''
  displayTitle.value = ''
  notifyAuthor.value = true
  error.value = ''
}

watch(open, (v) => { if (v) resetForm() })
watch(placement, (p) => { hours.value = DEFAULT_HOURS[p] })

function submit() {
  if (!post.value) return
  error.value = ''
  const startsAt = scheduled.value && startLocal.value ? new Date(startLocal.value).getTime() : undefined
  const r = store.add({ postId: post.value.id, placement: placement.value, boardCode: slot.value.boardCode, mode: mode.value, hours: hours.value, startsAt, displayTitle: displayTitle.value, notifyAuthor: notifyAuthor.value })
  if (!r.ok) { error.value = r.error ?? '지정하지 못했어요'; return }
  open.value = false
  const e = r.entry!
  emit('done', e.status === 'requested' ? '메인 인기글 후보로 운영팀에 보냈어요' : e.status === 'scheduled' ? '예약했어요' : `${store.boardName(e.boardCode)}에 지정했어요${r.dropped ? ' · 오래된 글 1개가 내려갔어요' : ''}`)
}
</script>

<style scoped lang="scss">
.head { height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 14px 0 24px; h2 { font-size: 20px; font-weight: 700; color: #222; margin: 0; } }
.apply { border-radius: 12px !important; font-weight: 700 !important; font-size: 16px !important; }
@media (max-width: 959px) {
  .head { height: 56px; padding: 0 6px 0 16px; h2 { font-size: 18px; } }
  .body { padding: 24px 16px !important; }
  .foot { gap: 12px !important; padding-left: 16px !important; padding-right: 16px !important; }
}
.body { padding: 24px !important; }
.target { font-size: 15px; line-height: 22px; margin-bottom: 16px; }
.label { font-size: 14px; font-weight: 700; margin-bottom: 8px; }
.hint { font-size: 12px; color: #595959; }
.end-at { margin: -8px 0 12px; font-size: 13px; color: #2456b3; }
.foot { flex-shrink: 0; display: flex; gap: 16px; align-items: center; padding: 16px 24px; padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px)); }
.reset { min-width: 72px; height: 48px; background: none; border: 0; font-size: 16px; font-weight: 600; color: #222; cursor: pointer; }
</style>
