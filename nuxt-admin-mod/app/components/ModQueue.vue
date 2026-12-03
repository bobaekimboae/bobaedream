<script setup lang="ts">
import { fmt, useFeatured } from '~/stores/featured'
import { LEGAL_REASONS, REMOVAL_REASONS, boardName, legalHoursLeft, total, useModeration, type Report } from '~/stores/moderation'
// 레딧 모드 대기열(Mod Queue) 방식: 카드마다 큰 버튼은 '유지'·'삭제' 둘, 나머지는 ··· 안에
useFeatured()
const mod = useModeration()
const showDone = ref(false)
const snack = ref('')
const delFor = ref<Report | null>(null)
const delReason = ref('abuse')
const sanctionFor = ref<string | null>(null)
const list = computed(() => showDone.value
  ? mod.reports.filter((r) => r.status !== 'open' && (mod.role !== 'board' || r.board === mod.myBoard))
  : mod.openReports)
const isLegal = (r: Report) => Object.keys(r.reasons).some((k) => LEGAL_REASONS.includes(k))
const reasons = (r: Report) => Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ')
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
    <div class="d-flex align-center mb-3">
      <div style="font-size: 15px; font-weight: 700">{{ showDone ? '처리한 신고' : `처리할 신고 ${mod.openReports.length}` }}</div>
      <v-spacer />
      <v-btn variant="text" size="small" @click="showDone = !showDone">{{ showDone ? '대기열로' : '처리한 것 보기' }}</v-btn>
    </div>

    <div v-if="!list.length" class="text-center pa-10 sub">{{ showDone ? '처리한 신고가 없어요' : '처리할 신고가 없어요 👍' }}</div>
    <v-card v-for="r in list" :key="r.id" class="mb-2 pa-3" rounded="lg" flat border>
      <div class="meta">{{ boardName(r.board) }} · {{ r.target === 'post' ? '글' : '댓글' }} · {{ r.author }} · {{ fmt(r.firstAt) }}</div>
      <div class="ellipsis2 mt-1" style="font-size: 16px; font-weight: 600">{{ r.excerpt }}</div>
      <div class="mt-1" style="font-size: 13px; color: #C62828">신고 {{ total(r) }} · {{ reasons(r) }}</div>
      <div v-if="isLegal(r) && r.status === 'open'" class="meta">회사 검토 대상 · {{ legalHoursLeft(r) > 0 ? `${legalHoursLeft(r)}시간 남음` : '기한 지남' }}</div>
      <div v-if="r.blinded && r.status === 'open'" class="meta">지금 가려져 있어요</div>
      <div v-if="r.result" class="sub mt-1">{{ r.result }} · {{ r.handledBy }}</div>

      <div v-if="r.status === 'open'" class="d-flex align-center mt-2" style="gap: 8px">
        <v-btn size="small" variant="outlined" prepend-icon="mdi-check" :disabled="!mod.can('report', r.board)" @click="run(() => mod.dismiss(r.id), '글을 그대로 두었어요')">유지</v-btn>
        <v-btn size="small" variant="outlined" color="error" prepend-icon="mdi-close" :disabled="!mod.can('delete', r.board)" @click="delFor = r; delReason = 'abuse'">삭제</v-btn>
        <v-spacer />
        <v-menu>
          <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-horizontal" size="small" variant="text" aria-label="더 많은 처리" /></template>
          <v-list density="compact">
            <v-list-item :disabled="!mod.can('blind', r.board)" :title="r.blinded ? '가리기 해제' : '잠시 가리기'" @click="run(() => mod.blind(r.id, !r.blinded), r.blinded ? '다시 보이게 했어요' : '가렸어요')" />
            <v-list-item :disabled="!mod.can('delete', r.board) || !mod.can('sanction', r.board)" title="스팸 처리(삭제 + 7일 정지)" @click="run(() => mod.spam(r.id), '스팸 처리했어요')" />
            <v-list-item :disabled="!mod.can('sanction', r.board)" title="작성자 제재" @click="sanctionFor = r.author" />
            <v-list-item v-if="isLegal(r)" title="회사로 넘기기" @click="run(() => mod.escalate(r.id), '회사 검토로 넘겼어요')" />
          </v-list>
        </v-menu>
      </div>
    </v-card>
    <div v-if="mod.role === 'monitor'" class="meta mt-2">모니터링 담당은 유지·가리기까지만 할 수 있어요.</div>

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
