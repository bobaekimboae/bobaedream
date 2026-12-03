import { defineStore } from 'pinia'

// 인기글 지정 상태. 지금은 이 브라우저(localStorage)에 저장하고, Laravel API 가 생기면 api 함수만 바꾼다.
// 계약(예정): GET/POST/PATCH/DELETE /api/community/admin/featured, PUT .../reorder

export type Placement = 'main' | 'board'
export type Mode = 'featured' | 'pinned'
export type Status = 'scheduled' | 'live' | 'ended' | 'removed'

export interface Post { id: number; board: string; title: string; views: number; comments: number; likes: number; createdAt: string }
export interface Featured {
  id: number; postId: number; placement: Placement; board: string | null; mode: Mode
  position: number; startsAt: string; endsAt: string; removed?: boolean; removedReason?: string; createdBy: string
}
export interface LogItem { at: string; who: string; text: string; undo?: number }

export const BOARDS: Record<string, string> = { free: '자유', blackbox: '블랙박스', car: '자동차', info: '정보', notice: '공지', adult: '후방주의' }
export const NO_MAIN_BOARDS = ['adult'] // 성인 · 후방주의 글은 메인 지정 불가
export const LIMITS: Record<Placement, Record<Mode, number>> = { main: { featured: 1, pinned: 2 }, board: { featured: 6, pinned: 2 } }
export const PERIODS = [{ label: '24시간', hours: 24 }, { label: '3일', hours: 72 }, { label: '7일', hours: 168 }]

const KEY = 'bbm-admin-featured-v1'
const h = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()

const SAMPLE_POSTS: Post[] = [
  { id: 101, board: 'blackbox', title: '고속도로 사고 블랙박스, 과실 비율 의견 부탁드립니다', views: 32104, comments: 412, likes: 1204, createdAt: h(-20) },
  { id: 102, board: 'car', title: '신차 출고 3년 차, 정비 기록 공유합니다', views: 18210, comments: 188, likes: 640, createdAt: h(-30) },
  { id: 103, board: 'free', title: '주차장 문콕 가해 차량 찾았습니다 (후기)', views: 15022, comments: 301, likes: 588, createdAt: h(-12) },
  { id: 104, board: 'car', title: '겨울철 타이어 공기압, 얼마가 맞나요?', views: 8120, comments: 96, likes: 210, createdAt: h(-8) },
  { id: 105, board: 'info', title: '중고차 계약 전 꼭 확인할 서류 정리', views: 7302, comments: 77, likes: 402, createdAt: h(-40) },
  { id: 106, board: 'blackbox', title: '신호 위반 차량과 교차로 사고 — 보험사 판정 후기', views: 18034, comments: 203, likes: 731, createdAt: h(-50) },
  { id: 107, board: 'blackbox', title: '주차장 출차 중 접촉 사고, 상대가 과실 0 주장', views: 9412, comments: 88, likes: 150, createdAt: h(-3) },
  { id: 108, board: 'blackbox', title: '야간 무단횡단 보행자 — 블박 공유합니다', views: 4021, comments: 31, likes: 66, createdAt: h(-2) },
  { id: 109, board: 'notice', title: '연말 안전운전 캠페인 안내', views: 2100, comments: 12, likes: 40, createdAt: h(-5) },
  { id: 110, board: 'free', title: '세차장 추천 부탁드립니다 (수원)', views: 3302, comments: 54, likes: 21, createdAt: h(-6) },
  { id: 111, board: 'adult', title: '[후방주의] 튜닝카 쇼 사진 모음', views: 22001, comments: 140, likes: 900, createdAt: h(-9) },
]

const SAMPLE_FEATURED: Featured[] = [
  { id: 1, postId: 101, placement: 'main', board: null, mode: 'featured', position: 1, startsAt: h(-5), endsAt: h(19), createdBy: '김보배' },
  { id: 2, postId: 102, placement: 'main', board: null, mode: 'pinned', position: 2, startsAt: h(-20), endsAt: h(52), createdBy: '이운영' },
  { id: 3, postId: 109, placement: 'main', board: null, mode: 'featured', position: 1, startsAt: h(34), endsAt: h(202), createdBy: '김보배' },
  { id: 4, postId: 106, placement: 'board', board: 'blackbox', mode: 'featured', position: 1, startsAt: h(-60), endsAt: h(10), createdBy: '이운영' },
  { id: 5, postId: 104, placement: 'main', board: null, mode: 'pinned', position: 4, startsAt: h(-120), endsAt: h(-48), createdBy: '이운영' },
]

export function statusOf(f: Featured, now = Date.now()): Status {
  if (f.removed) return 'removed'
  if (new Date(f.startsAt).getTime() > now) return 'scheduled'
  if (new Date(f.endsAt).getTime() <= now) return 'ended'
  return 'live'
}
export const STATUS_LABEL: Record<Status, string> = { scheduled: '예약', live: '노출 중', ended: '종료', removed: '내림' }
export const MODE_LABEL: Record<Mode, string> = { featured: '운영자 추천', pinned: '순위 고정' }
export function fmt(iso: string) {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
export function placeLabel(f: { placement: Placement; board: string | null }) {
  return f.placement === 'main' ? '커뮤니티 메인' : `${BOARDS[f.board ?? ''] ?? f.board} 게시판`
}

export const useFeatured = defineStore('featured', {
  state: () => ({ posts: SAMPLE_POSTS.map((x) => ({ ...x })) as Post[], items: SAMPLE_FEATURED.map((x) => ({ ...x })) as Featured[], logs: [] as LogItem[], me: '김보배', nextId: 100, now: Date.now() }),
  getters: {
    post: (s) => (id: number) => s.posts.find((p) => p.id === id),
    slotItems: (s) => (placement: Placement, board: string | null) =>
      s.items.filter((f) => f.placement === placement && (placement === 'main' || f.board === board))
        .sort((a, b) => a.mode.localeCompare(b.mode) || a.position - b.position),
    used(): (placement: Placement, board: string | null, mode: Mode) => number {
      return (placement, board, mode) => this.slotItems(placement, board).filter((f) => f.mode === mode && statusOf(f, this.now) === 'live').length
    },
  },
  actions: {
    load() {
      try {
        const raw = localStorage.getItem(KEY)
        if (raw) { const d = JSON.parse(raw); this.items = d.items; this.logs = d.logs; this.nextId = d.nextId }
      } catch { /* 처음 열거나 저장이 막힌 브라우저: 샘플로 시작 */ }
      this.tick()
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify({ items: this.items, logs: this.logs, nextId: this.nextId })) } catch { /* 무시 */ } },
    log(text: string, who = this.me, undo?: number) { this.logs.unshift({ at: new Date().toISOString(), who, text, ...(undo ? { undo } : {}) }); this.logs = this.logs.slice(0, 50) },
    // 기간이 끝난 지정을 이력에 남긴다(서버에서는 분 단위 스케줄러가 맡는다)
    tick() {
      this.now = Date.now()
      for (const f of this.items) {
        if (statusOf(f, this.now) === 'ended' && !f.removedReason) {
          f.removedReason = 'expired'
          this.log(`「${this.post(f.postId)?.title ?? f.postId}」 기간 종료로 내림`, '자동')
        }
      }
      this.save()
    },
    /** 칸이 차 있으면 가장 먼저 끝나는 노출 중 지정을 돌려준다(지정 전에 화면에 알림) */
    willReplace(placement: Placement, board: string | null, mode: Mode, startsAt: string): Featured | null {
      if (new Date(startsAt).getTime() > Date.now()) return null
      const live = this.slotItems(placement, board).filter((f) => f.mode === mode && statusOf(f, this.now) === 'live')
      if (live.length < LIMITS[placement][mode]) return null
      return [...live].sort((a, b) => a.endsAt.localeCompare(b.endsAt))[0] ?? null
    },
    canPlace(postId: number, placement: Placement): string | null {
      const p = this.post(postId)
      if (!p) return '글을 찾을 수 없어요'
      if (placement === 'main' && NO_MAIN_BOARDS.includes(p.board)) return '후방주의 게시판 글은 메인에 지정할 수 없어요'
      return null
    },
    add(input: { postId: number; placements: { placement: Placement; board: string | null }[]; mode: Mode; hours: number; startsAt?: string }) {
      const start = input.startsAt ?? new Date().toISOString()
      const end = new Date(new Date(start).getTime() + input.hours * 3600_000).toISOString()
      const title = this.post(input.postId)?.title ?? ''
      for (const pl of input.placements) {
        const err = this.canPlace(input.postId, pl.placement)
        if (err) throw new Error(err)
        const dup = this.slotItems(pl.placement, pl.board).find((f) => f.postId === input.postId && ['live', 'scheduled'].includes(statusOf(f, this.now)))
        if (dup) throw new Error(`이미 ${placeLabel(pl)}에 지정된 글이에요`)
        const startMs = new Date(start).getTime()
        if (startMs > Date.now()) {
          // 예약: 시작 시각에 이미 칸이 차 있으면 막는다(그때 노출 중일 지정 수로 판단)
          const atStart = this.slotItems(pl.placement, pl.board).filter((f) => f.mode === input.mode && !f.removed && new Date(f.startsAt).getTime() <= startMs && new Date(f.endsAt).getTime() > startMs)
          if (atStart.length >= LIMITS[pl.placement][input.mode]) throw new Error(`예약 시작 시각에 ${placeLabel(pl)} ${MODE_LABEL[input.mode]} 칸이 차 있어요. 시작 시각을 바꿔 주세요`)
        }
        const out = this.willReplace(pl.placement, pl.board, input.mode, start)
        if (out) { out.removed = true; out.removedReason = 'replaced'; this.log(`「${this.post(out.postId)?.title}」 칸이 차서 내림 (${placeLabel(out)})`) }
        const same = this.slotItems(pl.placement, pl.board).filter((f) => f.mode === input.mode && ['live', 'scheduled'].includes(statusOf(f, this.now)))
        this.items.push({ id: this.nextId++, postId: input.postId, placement: pl.placement, board: pl.board, mode: input.mode, position: input.mode === 'featured' ? same.length + 1 : 2 + same.length, startsAt: start, endsAt: end, createdBy: this.me })
        this.log(`「${title}」 ${placeLabel(pl)} ${MODE_LABEL[input.mode]} 지정 (${input.hours >= 24 ? input.hours / 24 + '일' : input.hours + '시간'})`)
      }
      this.tick()
    },
    extend(id: number, hours: number) {
      const f = this.items.find((x) => x.id === id); if (!f) return
      f.endsAt = new Date(Math.max(Date.now(), new Date(f.endsAt).getTime()) + hours * 3600_000).toISOString()
      f.removed = false; f.removedReason = undefined
      this.log(`「${this.post(f.postId)?.title}」 기간 ${fmt(f.endsAt)}까지 연장`)
      this.tick()
    },
    remove(id: number) {
      const f = this.items.find((x) => x.id === id); if (!f) return
      f.removed = true; f.removedReason = 'manual'
      this.log(`「${this.post(f.postId)?.title}」 ${placeLabel(f)}에서 내림`)
      this.save()
    },
    move(id: number, dir: -1 | 1) {
      const f = this.items.find((x) => x.id === id); if (!f) return
      const group = this.slotItems(f.placement, f.board).filter((x) => x.mode === f.mode && !x.removed).sort((a, b) => a.position - b.position)
      const i = group.indexOf(f); const j = i + dir
      if (j < 0 || j >= group.length) return
      const other = group[j]!
      ;[f.position, other.position] = [other.position, f.position]
      this.log(`「${this.post(f.postId)?.title}」 순서 ${dir < 0 ? '올림' : '내림'}`)
      this.save()
    },
    reset() { this.items = SAMPLE_FEATURED.map((x) => ({ ...x })); this.logs = []; this.nextId = 100; this.save() },
  },
})
