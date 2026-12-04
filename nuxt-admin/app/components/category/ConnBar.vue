<template>
  <!-- 멀티 카테고리 공통 머리: 제목 · 연결(목업/서버) · 배포본과 다른지 -->
  <div class="page-head mb-4">
    <div style="min-width: 0">
      <p class="crumb muted small">멀티 카테고리</p>
      <h1 class="page-title">{{ title }}</h1>
      <p class="muted">{{ desc }}</p>
    </div>
    <div class="d-flex ga-2 align-center flex-wrap">
      <button type="button" class="conn" :aria-label="`연결 바꾸기: 지금 ${connLabel}`" @click="open = true">
        <span class="dot" :class="store.conn.mode" />{{ connLabel }}
      </button>
      <v-chip v-if="store.diff" :color="store.diff.changed ? 'warning' : 'success'" variant="tonal" size="small" :to="store.diff.changed ? '/category/releases' : undefined">
        {{ store.diff.changed ? '배포 안 한 변경 있음' : `배포본 v${store.diff.release?.version ?? '-'}와 같음` }}
      </v-chip>
      <slot />
    </div>
  </div>

  <v-dialog v-model="open" max-width="480">
    <v-card rounded="lg">
      <v-card-title class="text-h6 pt-5 px-6">연결</v-card-title>
      <v-card-text class="px-6">
        <v-radio-group v-model="mode" hide-details class="mb-2">
          <v-radio value="mock" label="브라우저 목업(이 브라우저에만 저장, 서버 없이 시험)" />
          <v-radio value="server" label="서버(category-api)" />
        </v-radio-group>
        <div v-if="mode === 'server'">
          <v-text-field v-model="base" label="API 주소" placeholder="http://127.0.0.1:8790" class="mb-3" />
          <v-text-field v-model="token" label="관리자 토큰" type="password" autocomplete="off" class="mb-1" />
          <p class="muted small mb-3">토큰은 이 탭에만 기억해요(창을 닫으면 지워짐).</p>
        </div>
        <v-text-field v-model="actor" label="작업자 이름(기록에 남음)" maxlength="30" />
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-btn v-if="isMock" variant="text" @click="reset">예시 데이터로 되돌리기</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="open = false">취소</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!canApply" @click="apply">연결</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
defineProps<{ title: string; desc: string }>()
const store = useCategoryStore()
const open = ref(false)
const mode = ref<'mock' | 'server'>('mock'); const base = ref(''); const token = ref(''); const actor = ref('')
watch(open, (v) => { if (v) { mode.value = store.conn.mode; base.value = store.conn.base; token.value = store.conn.token; actor.value = store.conn.actor } })
const isMock = computed(() => store.conn.mode === 'mock')
const canApply = computed(() => mode.value === 'mock' || (!!base.value.trim() && !!token.value))
const connLabel = computed(() => (store.conn.mode === 'mock' ? '브라우저 목업' : `서버 ${store.conn.base.replace(/^https?:\/\//, '')}`))
async function apply() { open.value = false; await store.setConn({ mode: mode.value, base: base.value.trim(), token: token.value, actor: actor.value.trim() || '운영팀' }) }
async function reset() { open.value = false; await store.resetMock() }
</script>

<style scoped lang="scss">
.conn { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 16px; border: 1px solid #e4e7ec; background: #fff; font-size: 13px; font-weight: 500; color: #222; cursor: pointer; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #8c8c8c; &.server { background: #1e6b35; } }
</style>
