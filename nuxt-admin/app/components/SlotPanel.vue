<template>
  <section class="admin-card pa-0 mb-4">
    <header class="sec-head">
      <h3>{{ title }} <span class="muted num">{{ items.length }} / {{ limit }}</span></h3>
      <span class="muted small">{{ mode === 'featured' ? '맨 앞 카드로 보여요' : '목록 고정 자리 · 「인기」 표시' }}</span>
    </header>
    <p v-if="!items.length" class="empty">지정된 글이 없어요. 아래 후보에서 고르세요.</p>
    <ol v-else class="rows">
      <li v-for="(e, i) in items" :key="e.id" class="row">
        <span class="pos num">{{ i + 1 }}</span>
        <div class="main">
          <div class="t">
            <span :class="['badge', mode === 'pinned' ? 'pin' : 'rec']">{{ mode === 'pinned' ? '인기' : '운영자 추천' }}</span>
            <span v-if="store.statusOf(e) === 'scheduled'" class="badge notice">예약</span>
            <span class="title">{{ e.displayTitle || store.postById(e.postId)?.title }}</span>
          </div>
          <div class="meta muted">
            {{ store.boardName(store.postById(e.postId)?.board ?? null) }} · {{ e.createdBy }} ·
            <template v-if="store.statusOf(e) === 'scheduled'">{{ fmtTime(e.startsAt) }} 시작</template>
            <template v-else>{{ fmtLeft(e.endsAt, store.now) }}</template>
            <template v-if="e.displayTitle"> · 원래 제목 「{{ store.postById(e.postId)?.title }}」</template>
          </div>
        </div>
        <div v-if="canEdit" class="acts">
          <v-btn icon size="small" variant="text" :disabled="i === 0" aria-label="위로" @click="store.move(e.id, -1)"><v-icon :icon="mdiChevronUp" /></v-btn>
          <v-btn icon size="small" variant="text" :disabled="i === items.length - 1" aria-label="아래로" @click="store.move(e.id, 1)"><v-icon :icon="mdiChevronDown" /></v-btn>
          <v-btn size="small" variant="text" @click="extend(e.id)">+1일</v-btn>
          <v-btn size="small" variant="text" color="error" @click="removeOne(e.id)">해제</v-btn>
        </div>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { mdiChevronDown, mdiChevronUp } from '@mdi/js'
import { activeInSlot, fmtLeft, HOUR, LIMITS, type Mode, type Placement } from '~/lib/featured'

const props = defineProps<{ placement: Placement; boardCode: string | null; mode: Mode; canEdit: boolean }>()
const emit = defineEmits<{ removed: [entryId: number] }>()
const store = useFeaturedStore()

const title = computed(() => (props.mode === 'featured' ? '운영자 추천' : '순위 고정'))
const limit = computed(() => LIMITS[props.placement][props.mode])
const items = computed(() => activeInSlot(store.entries, { placement: props.placement, boardCode: props.boardCode, mode: props.mode }, store.now))

function fmtTime(t: number) {
  const d = new Date(t)
  return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function extend(id: number) {
  const e = store.entries.find((x) => x.id === id)
  if (e) store.update(id, { endsAt: e.endsAt + 24 * HOUR })
}
function removeOne(id: number) { emit('removed', id) }
</script>

<style scoped lang="scss">
.sec-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; padding: 16px 20px 12px; h3 { font-size: 16px; font-weight: 700; margin: 0; } }
.small { font-size: 13px; }
.empty { padding: 4px 20px 20px; color: #595959; font-size: 14px; }
.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 20px; border-top: 1px solid #f0f1f2; }
.pos { width: 20px; color: #595959; font-weight: 700; }
.main { flex: 1; min-width: 0; }
.t { display: flex; align-items: center; min-width: 0; }
.title { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { font-size: 13px; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acts { display: flex; align-items: center; flex-shrink: 0; }
@media (max-width: 600px) { .row { flex-wrap: wrap; } .acts { width: 100%; justify-content: flex-end; } }
</style>
