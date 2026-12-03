<script setup lang="ts">
import { BOARDS, fmt } from '~/stores/featured'
import { useModeration, type Sanction } from '~/stores/moderation'
const mod = useModeration()
const tab = ref<'active' | 'all' | 'appeals'>('active')
const q = ref('')
const open = ref<string | null>(null)       // 회원 프로필 패널(네이버 카페 Cafe Studio 「멤버 프로필 패널」 방식)
const sanctionFor = ref<string | null>(null)
const answer = ref<Record<number, string>>({})
const snack = ref('')
const now = computed(() => Date.now())
const active = computed(() => mod.sanctions.filter((s) => !s.lifted && (s.kind === 'ban' || (s.kind === 'mute' && s.until && new Date(s.until).getTime() > now.value))))
const members = computed(() => mod.members.filter((m) => !q.value || m.name.includes(q.value.trim())))
const openAppeals = computed(() => mod.appeals.filter((a) => a.status === 'open'))
const label = (s: Sanction) => (s.kind === 'warn' ? '경고' : s.kind === 'mute' ? `${s.days === 365 ? '1년' : s.days + '일'} 정지` : '영구 정지') + (s.scope && s.scope !== 'site' ? ` · ${BOARDS[s.scope]}만` : '')
const history = (name: string) => mod.sanctions.filter((s) => s.member === name)
function run(fn: () => void, msg: string) { try { fn(); snack.value = msg } catch (e) { snack.value = (e as Error).message } }
</script>

<template>
  <div class="pa-4">
    <v-btn-toggle v-model="tab" mandatory divided class="w-100 mb-3" variant="outlined" rounded="lg" selected-class="chip-on">
      <v-btn value="active" class="flex-grow-1">제재 중 {{ active.length }}</v-btn>
      <v-btn value="all" class="flex-grow-1">회원 찾기</v-btn>
      <v-btn value="appeals" class="flex-grow-1">이의제기 {{ openAppeals.length }}</v-btn>
    </v-btn-toggle>

    <template v-if="tab === 'active'">
      <div v-if="!active.length" class="text-center pa-8 sub">제재 중인 회원이 없어요</div>
      <v-card v-for="s in active" :key="s.id" class="mb-2 pa-3" rounded="lg" flat border>
        <div class="d-flex align-center" style="gap: 6px">
          <button class="name" @click="open = s.member">{{ s.member }}</button>
          <v-chip size="small" variant="flat" color="secondary">{{ label(s) }}</v-chip><v-spacer />
          <v-btn size="small" variant="outlined" :disabled="!mod.can(s.kind === 'ban' ? 'ban' : 'sanction')" @click="run(() => mod.lift(s.id), '제재를 풀었어요')">해제</v-btn>
        </div>
        <div class="meta mt-1">{{ s.reason }} · {{ fmt(s.at) }}{{ s.until ? ` ~ ${fmt(s.until)}` : '' }} · {{ s.by }}</div>
        <div v-if="s.note" class="sub mt-1">메모: {{ s.note }}</div>
      </v-card>
    </template>

    <template v-else-if="tab === 'all'">
      <v-text-field v-model="q" placeholder="닉네임으로 찾기" prepend-inner-icon="mdi-magnify" variant="solo-filled" flat rounded="pill" density="comfortable" hide-details class="mb-3" />
      <v-card rounded="lg" flat border>
        <div v-for="(m, i) in members" :key="m.name" class="d-flex align-center px-3 py-3" :style="i ? 'border-top:1px solid #EBEBEB' : ''">
          <button class="name flex-grow-1 text-left" @click="open = m.name">{{ m.name }}</button>
          <v-chip v-if="mod.activeSanction(m.name)" size="x-small" variant="flat" color="secondary" class="mr-2">제재 중</v-chip>
          <span class="meta">{{ m.level }} · 글 {{ m.posts }}</span>
        </div>
      </v-card>
    </template>

    <template v-else>
      <div class="meta mb-3">제재받은 회원이 알림에서 「이의제기」를 누르면 여기로 와요. 받아들이면 제재가 풀려요.</div>
      <div v-if="!mod.appeals.length" class="text-center pa-8 sub">이의제기가 없어요</div>
      <v-card v-for="a in mod.appeals" :key="a.id" class="mb-2 pa-3" rounded="lg" flat border>
        <div class="d-flex align-center" style="gap: 6px">
          <button class="name" @click="open = a.member">{{ a.member }}</button>
          <v-chip size="small" variant="outlined">{{ a.status === 'open' ? '답변 대기' : a.status === 'accepted' ? '받아들임' : '유지' }}</v-chip>
        </div>
        <div class="meta mt-1">{{ fmt(a.at) }} · 대상: {{ mod.sanctions.find((s) => s.id === a.sanctionId) ? label(mod.sanctions.find((s) => s.id === a.sanctionId)!) : '-' }}</div>
        <div class="mt-2" style="font-size: 15px">{{ a.text }}</div>
        <template v-if="a.status === 'open'">
          <v-textarea v-model="answer[a.id]" label="회원에게 보낼 답변" variant="outlined" rows="2" auto-grow rounded="lg" class="mt-3" hide-details />
          <div class="d-flex mt-2" style="gap: 8px">
            <v-btn size="small" variant="outlined" :disabled="!mod.can('appeal')" @click="run(() => mod.answerAppeal(a.id, false, answer[a.id] ?? ''), '제재를 유지했어요')">유지</v-btn>
            <v-btn size="small" color="secondary" :disabled="!mod.can('appeal')" @click="run(() => mod.answerAppeal(a.id, true, answer[a.id] ?? ''), '받아들이고 제재를 풀었어요')">받아들이기</v-btn>
          </div>
        </template>
        <div v-else class="sub mt-2">답변: {{ a.answer }}</div>
      </v-card>
    </template>

    <v-bottom-sheet :model-value="!!open" scrollable @update:model-value="open = null">
      <v-card rounded="t-xl" style="max-height: 85vh">
        <div class="d-flex align-center px-4 flex-shrink-0" style="height: 56px; border-bottom: 1px solid #E8E8E8">
          <div style="font-size: 18px; font-weight: 700">{{ open }}</div><v-spacer /><v-btn icon="mdi-close" variant="text" aria-label="닫기" @click="open = null" />
        </div>
        <v-card-text v-if="open" class="pa-4">
          <div class="sub mb-3">
            가입 {{ mod.members.find((m) => m.name === open)?.joinedAt ?? '-' }} · {{ mod.members.find((m) => m.name === open)?.level ?? '-' }} · 글 {{ mod.members.find((m) => m.name === open)?.posts ?? 0 }}
            · 경고 {{ mod.warnCount(open) }}회 · 지금 {{ mod.activeSanction(open) ? label(mod.activeSanction(open)!) : '정상' }}
          </div>
          <div class="label-h">제재 이력</div>
          <div v-if="!history(open).length" class="sub">이력이 없어요</div>
          <div v-for="s in history(open)" :key="s.id" class="py-2" style="border-top: 1px solid #EBEBEB">
            <div style="font-size: 15px">{{ label(s) }} · {{ s.reason }}<span v-if="s.lifted" class="meta"> (해제됨)</span></div>
            <div class="meta">{{ fmt(s.at) }} · {{ s.by }}</div>
          </div>
          <div class="label-h mt-4">신고된 글</div>
          <div v-for="r in mod.reports.filter((x) => x.author === open)" :key="r.id" class="py-2" style="border-top: 1px solid #EBEBEB">
            <div class="ellipsis2" style="font-size: 15px">{{ r.excerpt }}</div>
            <div class="meta">{{ r.status === 'open' ? '처리 대기' : r.result }}</div>
          </div>
        </v-card-text>
        <div class="px-4 pt-3 flex-shrink-0" style="padding-bottom: calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid #E8E8E8">
          <v-btn color="secondary" height="52" block style="font-weight: 700" :disabled="!mod.can('sanction')" @click="sanctionFor = open; open = null">제재하기</v-btn>
        </div>
      </v-card>
    </v-bottom-sheet>

    <SanctionSheet :member="sanctionFor" @close="sanctionFor = null" @done="(m) => { snack = m; sanctionFor = null }" />
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2400" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>
:deep(.chip-on){background:#222!important;color:#fff!important}
.label-h{font-size:14px;font-weight:700;color:#4F5660;margin-bottom:6px}
.name{font-size:16px;font-weight:600;color:#222;text-decoration:underline;text-underline-offset:2px;background:none;border:0;padding:0;cursor:pointer;min-height:32px}
</style>
