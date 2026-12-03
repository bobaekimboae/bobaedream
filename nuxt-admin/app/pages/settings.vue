<script setup lang="ts">
import { PERM_LABEL, ROLE_LABEL, ROLE_PERMS, WORD_ACTION_LABEL, useModeration, type Perm, type Role, type WordAction } from '~/stores/moderation'
const mod = useModeration()
const snack = ref('')
const newWord = ref('')
const newAction = ref<WordAction>('review')
const test = ref('')
const rules = reactive({ ...mod.rules })
watch(() => mod.rules, (r) => Object.assign(rules, r), { deep: true })
const result = computed(() => (test.value ? mod.checkText(test.value) : null))
const resultLabel: Record<string, string> = { ok: '그대로 올라가요', block: '등록이 막혀요', review: '운영자 검토 뒤 공개돼요', mask: '단어를 가리고 올라가요' }
const actions = Object.entries(WORD_ACTION_LABEL).map(([value, title]) => ({ value, title }))
function run(fn: () => void, msg: string) { try { fn(); snack.value = msg } catch (e) { snack.value = (e as Error).message } }
const roles = Object.keys(ROLE_LABEL) as Role[]
const perms = Object.keys(PERM_LABEL) as Perm[]
</script>

<template>
  <div class="pa-4">
    <div class="label-h">금칙어</div>
    <v-card rounded="lg" flat border class="pa-3 mb-2">
      <div class="d-flex" style="gap: 8px">
        <v-text-field v-model="newWord" placeholder="단어" variant="outlined" density="comfortable" rounded="lg" hide-details @keydown.enter="run(() => { mod.addWord(newWord, newAction); newWord = '' }, '금칙어를 넣었어요')" />
        <v-select v-model="newAction" :items="actions" variant="outlined" density="comfortable" rounded="lg" hide-details style="max-width: 150px" />
      </div>
      <v-btn block variant="outlined" class="mt-2" :disabled="!mod.can('words')" @click="run(() => { mod.addWord(newWord, newAction); newWord = '' }, '금칙어를 넣었어요')">추가</v-btn>
      <div class="d-flex flex-wrap mt-3" style="gap: 6px">
        <v-chip v-for="w in mod.words" :key="w.word" variant="outlined" :closable="mod.can('words')" @click:close="run(() => mod.removeWord(w.word), '금칙어를 뺐어요')">{{ w.word }} · {{ WORD_ACTION_LABEL[w.action] }}</v-chip>
      </div>
    </v-card>
    <v-card rounded="lg" flat border class="pa-3 mb-5">
      <v-text-field v-model="test" label="글을 넣어 시험해 보기" variant="outlined" density="comfortable" rounded="lg" hide-details />
      <div v-if="result" class="mt-2" style="font-size: 15px">
        <b>{{ resultLabel[result.action] }}</b><span v-if="result.hits.length" class="meta"> · 걸린 단어: {{ result.hits.join(', ') }}</span>
        <div v-if="result.action === 'mask'" class="sub mt-1">보이는 글: {{ result.masked }}</div>
      </div>
      <div class="meta mt-2">검토 대기 글은 지우지 않고 보관했다가 운영자가 풀어 줘요(네이버 카페 스팸 보관함 방식)</div>
    </v-card>

    <div class="label-h">자동 기준</div>
    <v-card rounded="lg" flat border class="pa-3 mb-5">
      <div class="d-flex flex-column" style="gap: 12px">
        <v-text-field v-model.number="rules.autoBlindReports" type="number" label="같은 글 신고 몇 건이면 자동 가리기 (0 = 끔)" variant="outlined" density="comfortable" rounded="lg" hide-details />
        <v-text-field v-model.number="rules.warnsToMute" type="number" label="경고 몇 번이면 자동 7일 정지 (0 = 끔)" variant="outlined" density="comfortable" rounded="lg" hide-details />
        <v-text-field v-model.number="rules.hotLikes" type="number" label="인기글 자동 후보 — 추천 수" variant="outlined" density="comfortable" rounded="lg" hide-details />
        <v-text-field v-model.number="rules.hotHours" type="number" label="인기글 자동 후보 — 올린 지 몇 시간 안" variant="outlined" density="comfortable" rounded="lg" hide-details />
      </div>
      <v-btn color="secondary" block height="48" class="mt-3" :disabled="!mod.can('settings')" @click="run(() => mod.setRules({ ...rules }), '기준을 저장했어요')">저장</v-btn>
    </v-card>

    <div class="label-h">운영자 권한</div>
    <v-card rounded="lg" flat border class="mb-2" style="overflow-x: auto">
      <table class="perm">
        <thead><tr><th></th><th v-for="r in roles" :key="r">{{ ROLE_LABEL[r] }}</th></tr></thead>
        <tbody><tr v-for="p in perms" :key="p"><td>{{ PERM_LABEL[p] }}</td><td v-for="r in roles" :key="r" class="text-center">{{ ROLE_PERMS[r].includes(p) ? '○' : '–' }}</td></tr></tbody>
      </table>
    </v-card>
    <div class="meta mb-6">게시판 운영자는 맡은 게시판만 처리하고, 제재도 그 게시판 한정으로만 걸 수 있어요. 오른쪽 위 이름표를 눌러 권한을 바꿔 시험할 수 있어요.</div>
    <v-snackbar :close-on-back="false" :model-value="!!snack" timeout="2200" color="secondary" @update:model-value="snack = ''">{{ snack }}</v-snackbar>
  </div>
</template>
<style scoped>
.label-h{font-size:14px;font-weight:700;color:#4F5660;margin-bottom:8px}
.perm{width:100%;border-collapse:collapse;font-size:14px}
.perm th,.perm td{padding:10px 8px;border-bottom:1px solid #EBEBEB;white-space:nowrap}
.perm th{font-weight:700;color:#4F5660;font-size:13px}
.perm tr:last-child td{border-bottom:0}
</style>
