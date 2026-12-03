<script setup lang="ts">
import { BOARDS, MODE_LABEL, STATUS_LABEL, fmt, placeLabel, statusOf, useFeatured } from '~/stores/featured'
import { useModeration } from '~/stores/moderation'
const store = useFeatured()
const mod = useModeration()
const snack = ref('')
const who = ref('전체')
const people = computed(() => ['전체', ...new Set(store.logs.map((l) => l.who))])
const logs = computed(() => store.logs.filter((l) => who.value === '전체' || l.who === who.value))
// 운영자별 이번 달 처리 건수(티에바·웨이보 월간 운영자 평가 참고)
const monthly = computed(() => {
  const m = new Date().getMonth(); const out: Record<string, number> = {}
  for (const l of store.logs) if (new Date(l.at).getMonth() === m && l.who !== '자동') out[l.who] = (out[l.who] ?? 0) + 1
  return Object.entries(out).sort((a, b) => b[1] - a[1])
})
function revert(id: number) { try { mod.revert(id); snack.value = '되돌렸어요' } catch (e) { snack.value = (e as Error).message } }
const done = computed(() => store.items.filter((f) => ['ended', 'removed'].includes(statusOf(f, store.now))))
const confirmReset = ref(false)
</script>
<template>
  <div class="pa-4">
    <div class="label-h">이번 달 운영자별 처리</div>
    <v-card rounded="lg" flat border class="mb-4 pa-3">
      <div v-if="!monthly.length" class="sub">아직 없어요</div>
      <div v-for="[n, c] in monthly" :key="n" class="d-flex py-1"><span style="font-size: 15px">{{ n }}</span><v-spacer /><b>{{ c }}건</b></div>
    </v-card>
    <div class="d-flex align-center mb-2"><div class="label-h mb-0">작업 기록</div><v-spacer />
      <v-select v-model="who" :items="people" density="compact" variant="outlined" rounded="lg" hide-details style="max-width: 140px" />
    </div>
    <v-card rounded="lg" flat border class="mb-4">
      <div v-if="!logs.length" class="pa-4 sub">아직 기록이 없어요. 지정·신고 처리·제재를 하면 여기에 남아요.</div>
      <div v-for="(l, i) in logs" :key="i" class="d-flex align-center px-4 py-3" :style="i ? 'border-top:1px solid #EBEBEB' : ''">
        <div class="flex-grow-1" style="min-width: 0"><div style="font-size: 15px">{{ l.text }}</div><div class="meta">{{ fmt(l.at) }} · {{ l.who }}</div></div>
        <v-btn v-if="l.undo && mod.undo?.id === l.undo" size="small" variant="outlined" class="ml-2" @click="revert(l.undo)">되돌리기</v-btn>
      </div>
    </v-card>
    <div class="label-h">끝난 인기글</div>
    <v-card rounded="lg" flat border class="mb-4">
      <div v-for="(f, i) in done" :key="f.id" class="px-4 py-3" :style="i ? 'border-top:1px solid #EBEBEB' : ''">
        <div class="ellipsis2" style="font-size: 15px">{{ store.post(f.postId)?.title }}</div>
        <div class="meta">{{ placeLabel(f) }} · {{ MODE_LABEL[f.mode] }} · {{ STATUS_LABEL[statusOf(f, store.now)] }} · {{ fmt(f.endsAt) }}</div>
      </div>
      <div v-if="!done.length" class="pa-4 sub">끝난 인기글이 없어요</div>
    </v-card>
    <v-btn variant="text" color="error" block @click="confirmReset = true">샘플 데이터로 되돌리기</v-btn>
    <v-dialog v-model="confirmReset" max-width="320"><v-card class="pa-4" rounded="lg">
      <div style="font-weight: 700" class="mb-2">처음 상태로 되돌릴까요?</div><div class="sub mb-4">이 브라우저에 저장한 지정·기록이 지워져요.</div>
      <div class="d-flex justify-end" style="gap: 8px"><v-btn variant="text" @click="confirmReset = false">취소</v-btn><v-btn color="secondary" @click="store.reset(); mod.reset(); confirmReset = false">되돌리기</v-btn></div>
    </v-card></v-dialog>
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2200" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>.label-h{font-size:14px;font-weight:700;color:#4F5660;margin-bottom:8px}</style>
