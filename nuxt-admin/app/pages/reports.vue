<script setup lang="ts">
import { fmt, useFeatured } from '~/stores/featured'
import { LEGAL_REASONS, REMOVAL_REASONS, boardName, legalHoursLeft, total, useModeration, type Report } from '~/stores/moderation'
const f = useFeatured()
const mod = useModeration()
const tab = ref<'open' | 'blinded' | 'closed'>('open')
const snack = ref('')
const delFor = ref<Report | null>(null)
const delReason = ref('abuse')
const sanctionFor = ref<string | null>(null)
const list = computed(() => {
  const mine = mod.reports.filter((r) => mod.role !== 'board' || r.board === mod.myBoard)
  if (tab.value === 'open') return mod.openReports
  if (tab.value === 'blinded') return mine.filter((r) => r.status === 'open' && r.blinded)
  return mine.filter((r) => r.status !== 'open')
})
const isLegal = (r: Report) => Object.keys(r.reasons).some((k) => LEGAL_REASONS.includes(k))
function run(fn: () => string | void, msg: string) {
  try { const out = fn(); snack.value = typeof out === 'string' && out ? `${msg} · 안내: ${out}` : msg } catch (e) { snack.value = (e as Error).message }
}
function doDelete() {
  const r = delFor.value; if (!r) return
  run(() => mod.removeTarget(r.id, delReason.value), '삭제했어요'); delFor.value = null
}
</script>

<template>
  <div class="pa-4">
    <v-btn-toggle v-model="tab" mandatory divided class="w-100 mb-3" variant="outlined" rounded="lg" selected-class="chip-on">
      <v-btn value="open" class="flex-grow-1">처리 대기 {{ mod.openReports.length }}</v-btn>
      <v-btn value="blinded" class="flex-grow-1">가려진 글</v-btn>
      <v-btn value="closed" class="flex-grow-1">처리 끝</v-btn>
    </v-btn-toggle>
    <div v-if="tab === 'open'" class="meta mb-3">신고 많은 순 · 같은 글 신고 {{ mod.rules.autoBlindReports }}건이면 운영자 확인 전까지 자동으로 가려져요</div>

    <div v-if="!list.length" class="text-center pa-8 sub">{{ tab === 'open' ? '처리할 신고가 없어요' : '목록이 비어 있어요' }}</div>
    <v-card v-for="r in list" :key="r.id" class="mb-2 pa-3" rounded="lg" flat border>
      <div class="d-flex align-center flex-wrap mb-1" style="gap: 6px">
        <v-chip size="small" variant="flat" color="error">신고 {{ total(r) }}</v-chip>
        <v-chip size="small" variant="outlined">{{ r.target === 'post' ? '글' : '댓글' }} · {{ boardName(r.board) }}</v-chip>
        <v-chip v-if="r.blinded && r.status === 'open'" size="small" variant="outlined">가려짐</v-chip>
        <v-chip v-if="isLegal(r) && r.status === 'open'" size="small" variant="outlined" color="primary">회사 검토 · {{ legalHoursLeft(r) > 0 ? `${legalHoursLeft(r)}시간 남음` : '기한 지남' }}</v-chip>
      </div>
      <div class="ellipsis2" style="font-size: 16px; font-weight: 600">{{ r.excerpt }}</div>
      <div class="meta mt-1">작성자 {{ r.author }} · 첫 신고 {{ fmt(r.firstAt) }}</div>
      <div class="meta">사유: {{ Object.entries(r.reasons).map(([k, v]) => `${k} ${v}`).join(' · ') }}</div>
      <div v-if="r.result" class="sub mt-1">{{ r.result }} · {{ r.handledBy }}</div>

      <div v-if="r.status === 'open'" class="d-flex flex-wrap mt-2" style="gap: 8px">
        <v-btn size="small" variant="outlined" :disabled="!mod.can('blind', r.board)" @click="run(() => mod.blind(r.id, !r.blinded), r.blinded ? '다시 보이게 했어요' : '가렸어요')">{{ r.blinded ? '가리기 해제' : '가리기' }}</v-btn>
        <v-btn size="small" variant="outlined" color="error" :disabled="!mod.can('delete', r.board)" @click="delFor = r; delReason = 'abuse'">삭제</v-btn>
        <v-btn size="small" variant="outlined" color="error" :disabled="!mod.can('delete', r.board) || !mod.can('sanction', r.board)" @click="run(() => mod.spam(r.id), '스팸 처리했어요(삭제 + 7일 정지)')">스팸 처리</v-btn>
        <v-btn size="small" variant="outlined" :disabled="!mod.can('sanction', r.board)" @click="sanctionFor = r.author">작성자 제재</v-btn>
        <v-btn size="small" variant="text" :disabled="!mod.can('report', r.board)" @click="run(() => mod.dismiss(r.id), '신고를 기각했어요')">기각</v-btn>
        <v-btn v-if="isLegal(r)" size="small" variant="text" color="primary" @click="run(() => mod.escalate(r.id), '회사 검토로 넘겼어요')">회사로 넘기기</v-btn>
      </div>
      <div v-if="r.status === 'open' && mod.role === 'monitor'" class="meta mt-2">모니터링 담당은 가리기까지만 할 수 있어요. 삭제·제재는 운영자가 해요.</div>
    </v-card>

    <v-bottom-sheet :model-value="!!delFor" @update:model-value="delFor = null">
      <v-card rounded="t-xl">
        <div class="d-flex align-center px-4" style="height: 56px; border-bottom: 1px solid #E8E8E8">
          <div style="font-size: 18px; font-weight: 700">삭제 사유</div><v-spacer /><v-btn icon="mdi-close" variant="text" aria-label="닫기" @click="delFor = null" />
        </div>
        <div class="pa-4">
          <v-radio-group v-model="delReason" hide-details>
            <v-radio v-for="x in REMOVAL_REASONS" :key="x.key" :value="x.key" :label="x.label" color="secondary" />
          </v-radio-group>
          <div class="sub mt-3 pa-3" style="background: #F4F4F4; border-radius: 8px">작성자에게 가는 안내: {{ REMOVAL_REASONS.find((x) => x.key === delReason)?.notice }}</div>
        </div>
        <div class="d-flex px-4 pb-4" style="gap: 12px">
          <v-btn variant="text" height="52" width="92" @click="delFor = null">취소</v-btn>
          <v-btn color="secondary" height="52" class="flex-grow-1" style="font-weight: 700" @click="doDelete">삭제하고 안내 보내기</v-btn>
        </div>
      </v-card>
    </v-bottom-sheet>

    <SanctionSheet :member="sanctionFor" @close="sanctionFor = null" @done="(m) => { snack = m; sanctionFor = null }" />
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2600" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>:deep(.chip-on){background:#222!important;color:#fff!important}</style>
