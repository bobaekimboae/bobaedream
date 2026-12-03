<template>
  <!-- 칸 = 레딧 「커뮤니티 하이라이트」처럼 정해진 수만큼 자리를 보여 준다: 찬 자리 + 빈 자리(점선). 남은 시간은 막대로 -->
  <section class="admin-card pa-0 mb-4" :aria-label="`${placement === 'main' ? '메인' : '게시판'} ${title} 칸`">
    <header class="sec-head">
      <div class="d-flex align-center ga-2">
        <h3>{{ title }}</h3>
        <span class="usage num" :class="{ full: items.length >= limit }">{{ items.length }} / {{ limit }}</span>
      </div>
      <span class="muted small">{{ mode === 'featured' ? '사용자 화면 맨 위 카드' : '목록 맨 위 고정 · 「인기」 표시' }}</span>
    </header>
    <ol class="rows" @dragover.prevent>
      <li
        v-for="(e, i) in items"
        :key="e.id"
        class="row"
        :class="{ dragging: dragId === e.id, over: overId === e.id && dragId !== e.id }"
        :draggable="canEdit"
        @dragstart="onDragStart(e.id, $event)"
        @dragenter.prevent="overId = e.id"
        @drop.prevent="onDrop(e.id)"
        @dragend="dragId = overId = null"
      >
        <span v-if="canEdit" class="handle" aria-hidden="true"><v-icon :icon="mdiDragVertical" size="20" /></span>
        <span class="pos num">{{ i + 1 }}</span>
        <div class="main">
          <div class="t">
            <span :class="['badge', mode === 'pinned' ? 'pin' : 'rec']">{{ mode === 'pinned' ? '인기' : '운영자 추천' }}</span>
            <span v-if="store.statusOf(e) === 'scheduled'" class="badge notice">예약</span>
            <span class="title">{{ e.displayTitle || store.postById(e.postId)?.title }}</span>
          </div>
          <div class="meta muted">
            {{ store.boardName(store.postById(e.postId)?.board ?? null) }} · {{ e.createdBy }}
            <template v-if="e.displayTitle"> · 원래 제목 「{{ store.postById(e.postId)?.title }}」</template>
          </div>
          <div class="timer">
            <div class="bar" role="progressbar" :aria-valuenow="Math.round(left(e) * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`남은 기간 ${fmtLeftText(e)}`">
              <span :style="{ width: `${left(e) * 100}%` }" :class="{ low: left(e) < 0.2, wait: store.statusOf(e) === 'scheduled' }" />
            </div>
            <span class="muted small num">{{ fmtLeftText(e) }}</span>
          </div>
        </div>
        <div v-if="canEdit" class="acts">
          <v-btn class="updown" icon size="small" variant="text" :disabled="i === 0" aria-label="위로" @click="store.move(e.id, -1)"><v-icon :icon="mdiChevronUp" /></v-btn>
          <v-btn class="updown" icon size="small" variant="text" :disabled="i === items.length - 1" aria-label="아래로" @click="store.move(e.id, 1)"><v-icon :icon="mdiChevronDown" /></v-btn>
          <v-menu location="bottom end">
            <template #activator="{ props: p }">
              <v-btn v-bind="p" icon size="small" variant="text" aria-label="더보기"><v-icon :icon="mdiDotsHorizontal" /></v-btn>
            </template>
            <v-list density="compact" min-width="160">
              <v-list-item class="updown-m" title="위로" :disabled="i === 0" @click="store.move(e.id, -1)" />
              <v-list-item class="updown-m" title="아래로" :disabled="i === items.length - 1" @click="store.move(e.id, 1)" />
              <v-list-item title="1일 늘리기" :disabled="!canExtend(e, 24)" @click="extend(e.id, 24)" />
              <v-list-item title="3일 늘리기" :disabled="!canExtend(e, 72)" @click="extend(e.id, 72)" />
              <v-list-item title="해제" base-color="error" @click="emit('removed', e.id)" />
            </v-list>
          </v-menu>
        </div>
      </li>
      <li v-for="n in empty" :key="`empty-${n}`" class="row empty-slot">
        <span v-if="canEdit" class="handle" />
        <span class="pos num muted">{{ items.length + n }}</span>
        <span class="muted small">빈 칸 — 아래 후보에서 「지정」을 누르세요</span>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { mdiChevronDown, mdiChevronUp, mdiDotsHorizontal, mdiDragVertical } from '@mdi/js'
import { activeInSlot, fmtLeft, HOUR, LIMITS, MAX_HOURS, type Entry, type Mode, type Placement } from '~/lib/featured'

const props = defineProps<{ placement: Placement; boardCode: string | null; mode: Mode; canEdit: boolean }>()
const emit = defineEmits<{ removed: [entryId: number] }>()
const store = useFeaturedStore()

const title = computed(() => (props.mode === 'featured' ? '운영자 추천' : '순위 고정'))
const limit = computed(() => LIMITS[props.placement][props.mode])
const items = computed(() => activeInSlot(store.entries, { placement: props.placement, boardCode: props.boardCode, mode: props.mode }, store.now))
const empty = computed(() => Math.max(0, limit.value - items.value.length))

const dragId = ref<number | null>(null)
const overId = ref<number | null>(null)
function onDragStart(id: number, ev: DragEvent) { dragId.value = id; ev.dataTransfer?.setData('text/plain', String(id)) }
function onDrop(targetId: number) {
  const from = dragId.value
  dragId.value = overId.value = null
  if (from === null || from === targetId) return
  const ids = items.value.map((e) => e.id).filter((id) => id !== from)
  ids.splice(ids.indexOf(targetId) + (items.value.findIndex((e) => e.id === from) < items.value.findIndex((e) => e.id === targetId) ? 1 : 0), 0, from)
  store.reorder(ids)
}

function left(e: Entry) {
  if (store.statusOf(e) === 'scheduled') return 1
  return Math.max(0, Math.min(1, (e.endsAt - store.now) / Math.max(1, e.endsAt - e.startsAt)))
}
function fmtTime(t: number) {
  const d = new Date(t)
  return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function fmtLeftText(e: Entry) {
  return store.statusOf(e) === 'scheduled' ? `${fmtTime(e.startsAt)} 시작` : `${fmtLeft(e.endsAt, store.now)} · ${fmtTime(e.endsAt)}까지`
}
/** 전체 기간은 최대 720시간(30일) — 서버 규칙과 같음 */
function canExtend(e: Entry, hours: number) { return e.endsAt + hours * HOUR - e.startsAt <= MAX_HOURS * HOUR }
function extend(id: number, hours: number) {
  const e = store.entries.find((x) => x.id === id)
  if (e && canExtend(e, hours)) store.update(id, { endsAt: e.endsAt + hours * HOUR })
}
</script>

<style scoped lang="scss">
.sec-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 16px 20px 12px; h3 { font-size: 16px; font-weight: 700; margin: 0; } }
.usage { font-size: 12px; font-weight: 700; color: #2456b3; background: #edf3ff; border-radius: 10px; padding: 2px 8px; &.full { color: #8a5300; background: #fff6e5; } }
.small { font-size: 13px; }
.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 12px; border-top: 1px solid #f0f1f2; background: #fff; transition: background 0.12s; }
.row[draggable='true'] { cursor: grab; }
.row.dragging { opacity: 0.4; }
.row.over { box-shadow: inset 0 2px 0 #306bd9; }
.handle { width: 20px; color: #b0b0b0; display: inline-flex; }
.pos { width: 18px; color: #595959; font-weight: 700; text-align: center; }
.main { flex: 1; min-width: 0; }
.t { display: flex; align-items: center; min-width: 0; }
.title { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { font-size: 13px; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.timer { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.bar { flex: 0 0 120px; height: 4px; border-radius: 2px; background: #eef0f2; overflow: hidden; span { display: block; height: 100%; background: #306bd9; &.low { background: #d93025; } &.wait { background: #b0b0b0; } } }
.acts { display: flex; align-items: center; flex-shrink: 0; }
.empty-slot { border-top-style: dashed; color: #8c8c8c; background: #fcfcfd; cursor: default; }
.updown-m { display: none; }
@media (max-width: 600px) { .handle, .updown { display: none; } .updown-m { display: flex; } .acts { align-self: flex-start; } .bar { flex-basis: 64px; } }
</style>
