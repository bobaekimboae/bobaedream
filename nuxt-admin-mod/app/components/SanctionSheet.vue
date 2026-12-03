<script setup lang="ts">
import { BOARDS } from '~/stores/featured'
import { LADDER, REMOVAL_REASONS, SANCTION_DAYS, useModeration, type SanctionKind } from '~/stores/moderation'

// 회원 제재 시트: 사유 · 단계(기간) · 범위 · 운영진 메모 · 회원 안내(레딧 밴 입력 4칸 + 클리앙 누적 단계표 + 디시 게시판 한정 제한)
const props = defineProps<{ member: string | null }>()
const emit = defineEmits<{ close: []; done: [msg: string] }>()
const mod = useModeration()
const kind = ref<SanctionKind>('warn')
const days = ref(7)
const reason = ref(REMOVAL_REASONS[0]!.label)
const scope = ref('site')
const note = ref('')
const message = ref('')
const purge = ref(false)
const err = ref('')
const step = computed(() => (props.member ? mod.nextStep(props.member) : LADDER[0]!))
const reasons = REMOVAL_REASONS.map((x) => x.label).concat('기타 운영 원칙 위반')
const scopes = computed(() => [{ value: 'site', title: '사이트 전체' }, ...Object.entries(BOARDS).map(([value, t]) => ({ value, title: `${t} 게시판만` }))]
  .filter((x) => mod.role !== 'board' || x.value === mod.myBoard))

watch(() => props.member, (m) => {
  if (!m) return
  const s = mod.nextStep(m)
  kind.value = s.kind; days.value = s.days ?? 7
  scope.value = mod.role === 'board' ? mod.myBoard : 'site'
  note.value = ''; purge.value = false; err.value = ''
  message.value = ''
})
const autoMessage = computed(() => {
  const what = kind.value === 'warn' ? '경고를 받았어요' : kind.value === 'mute' ? `${days.value}일 동안 글·댓글을 쓸 수 없어요` : '이용이 영구 정지됐어요'
  const where = scope.value === 'site' ? '' : `(${BOARDS[scope.value]} 게시판) `
  return `「${reason.value}」 사유로 ${where}${what}. 이의가 있으면 알림의 「이의제기」를 눌러 주세요.`
})
function submit() {
  if (!props.member) return
  try {
    const label = mod.sanction({ member: props.member, kind: kind.value, days: kind.value === 'mute' ? days.value : undefined, reason: reason.value, scope: scope.value, board: scope.value === 'site' ? undefined : scope.value, note: note.value.trim() || undefined, message: message.value.trim() || autoMessage.value, purgeDays: purge.value ? 7 : undefined })
    emit('done', `${props.member} ${label}`)
  } catch (e) { err.value = (e as Error).message }
}
</script>

<template>
  <v-bottom-sheet :model-value="!!member" scrollable @update:model-value="emit('close')">
    <v-card rounded="t-xl" style="max-height: 90vh">
      <div class="d-flex align-center px-4 flex-shrink-0" style="height: 56px; border-bottom: 1px solid #E8E8E8">
        <div style="font-size: 18px; font-weight: 700">{{ member }} 제재</div><v-spacer /><v-btn icon="mdi-close" variant="text" aria-label="닫기" @click="emit('close')" />
      </div>
      <v-card-text class="pa-4">
        <div class="sub mb-3 pa-3" style="background: #F4F4F4; border-radius: 8px">
          지난 제재 {{ mod.sanctions.filter((x) => x.member === member && !x.lifted && x.by !== '자동').length }}건 · 경고 {{ member ? mod.warnCount(member) : 0 }}회 → 추천 단계 <b>{{ step.label }}</b>
        </div>
        <div class="label-h">단계</div>
        <v-chip-group v-model="kind" mandatory selected-class="chip-on" class="mb-2">
          <v-chip value="warn" variant="outlined">경고</v-chip>
          <v-chip value="mute" variant="outlined">기간 정지</v-chip>
          <v-chip value="ban" variant="outlined" :disabled="!mod.can('ban')">영구 정지</v-chip>
        </v-chip-group>
        <template v-if="kind === 'mute'">
          <div class="label-h">기간</div>
          <v-chip-group v-model="days" mandatory selected-class="chip-on" class="mb-2">
            <v-chip v-for="d in SANCTION_DAYS" :key="d" :value="d" variant="outlined">{{ d === 365 ? '1년' : `${d}일` }}</v-chip>
          </v-chip-group>
        </template>
        <v-select v-model="reason" :items="reasons" label="사유" variant="outlined" density="comfortable" rounded="lg" class="mb-2" hide-details />
        <v-select v-model="scope" :items="scopes" label="범위" variant="outlined" density="comfortable" rounded="lg" class="mt-3 mb-2" hide-details />
        <v-checkbox v-model="purge" label="최근 7일 글·댓글도 함께 가리기" color="secondary" hide-details density="comfortable" />
        <v-textarea v-model="note" label="운영진 메모 (회원에게 안 보임)" variant="outlined" rows="2" auto-grow rounded="lg" class="mt-2" hide-details />
        <v-textarea v-model="message" :placeholder="autoMessage" label="회원에게 가는 안내" variant="outlined" rows="3" auto-grow rounded="lg" class="mt-3" persistent-placeholder hide-details />
        <v-alert v-if="err" type="error" variant="tonal" density="compact" class="mt-3">{{ err }}</v-alert>
      </v-card-text>
      <div class="d-flex px-4 pt-3 flex-shrink-0" style="gap: 12px; padding-bottom: calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid #E8E8E8">
        <v-btn variant="text" height="52" width="92" @click="emit('close')">취소</v-btn>
        <v-btn color="secondary" height="52" class="flex-grow-1" style="font-weight: 700" @click="submit">제재하기</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>
<style scoped>.label-h{font-size:14px;font-weight:700;color:#4F5660;margin-bottom:4px}:deep(.chip-on){background:#222!important;color:#fff!important}</style>
