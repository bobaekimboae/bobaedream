// 인기글 지정 규칙(노션 「커뮤니티 인기글 지정 통합 명세」 42bee9c4b60681a0a438c0be40fb2bae)
// 화면·저장소와 떨어진 순수 함수만 둔다. Laravel 서버로 옮겨도 같은 규칙을 쓴다.

export type Placement = 'main' | 'board'
export type Mode = 'featured' | 'pinned'
export type Status = 'requested' | 'scheduled' | 'live' | 'ended' | 'removed' | 'rejected'
export type Role = 'staff' | 'manager'
export type PostFlag = 'report' | 'blind' | 'deleted' | 'adult' | 'politics'

export interface Board { code: string; name: string; desc: string; mainExcluded?: boolean }

export interface Post {
  id: number
  board: string
  title: string
  author: string
  like: number
  cmt: number
  view: number
  hoursAgo: number
  flags?: PostFlag[]
}

export interface Entry {
  id: number
  postId: number
  placement: Placement
  boardCode: string | null
  mode: Mode
  position: number
  displayTitle: string
  notifyAuthor: boolean
  startsAt: number
  endsAt: number
  status: Status
  createdBy: string
  createdRole: Role
  createdAt: number
  reviewedBy?: string
  removedReason?: string
}

export interface LogItem { id: number; at: number; actor: string; action: string; detail: string }

export const HOUR = 3_600_000

export const LIMITS: Record<Placement, Record<Mode, number>> = {
  main: { featured: 3, pinned: 2 },
  board: { featured: 6, pinned: 2 },
}

export const DEFAULT_HOURS: Record<Placement, number> = { main: 24, board: 72 }
/** 지정 기간 상한(시간) — 서버 검증 1~720과 같음 */
export const MAX_HOURS = 720

export const MODE_LABEL: Record<Mode, string> = { featured: '운영자 추천', pinned: '순위 고정' }
export const STATUS_LABEL: Record<Status, string> = {
  requested: '메인 검토 중',
  scheduled: '예약',
  live: '노출 중',
  ended: '기간 끝남',
  removed: '해제됨',
  rejected: '반려',
}

/** 자동 순위 점수: 추천×3 + 댓글×2 + 조회÷100, 24시간마다 절반 */
export function score(p: Post): number {
  const raw = p.like * 3 + p.cmt * 2 + p.view / 100
  return Math.round(raw * Math.pow(0.5, p.hoursAgo / 24))
}

/** 지정할 수 없으면 이유, 할 수 있으면 null */
export function blockReason(p: Post, placement: Placement): string | null {
  const f = p.flags ?? []
  if (f.includes('deleted')) return '삭제된 글'
  if (f.includes('blind')) return '블라인드 처리된 글'
  if (f.includes('report')) return '신고 처리 중인 글'
  if (placement === 'main' && f.includes('adult')) return '성인·후방주의 글은 메인에 올릴 수 없어요'
  return null
}

/** 자동 순위 후보 조건: 추천 20 이상, 72시간 이내, 메인은 정치 제외 */
export function autoEligible(p: Post, placement: Placement): boolean {
  if (blockReason(p, placement)) return false
  if (p.like < 20 || p.hoursAgo > 72) return false
  if (placement === 'main' && (p.flags ?? []).includes('politics')) return false
  return true
}

/** 시각에 맞춘 실제 상태(예약 → 노출 중 → 기간 끝남) */
export function effectiveStatus(e: Entry, now: number): Status {
  if (e.status === 'scheduled' || e.status === 'live') {
    if (now >= e.endsAt) return 'ended'
    if (now >= e.startsAt) return 'live'
    return 'scheduled'
  }
  return e.status
}

export function slotKey(e: Pick<Entry, 'placement' | 'boardCode' | 'mode'>): string {
  return `${e.placement}:${e.boardCode ?? '-'}:${e.mode}`
}

/** 같은 칸에서 노출 중이거나 예약된 항목(위치 순) */
export function activeInSlot(entries: Entry[], slot: Pick<Entry, 'placement' | 'boardCode' | 'mode'>, now: number): Entry[] {
  const key = slotKey(slot)
  return entries
    .filter((e) => slotKey(e) === key && ['live', 'scheduled'].includes(effectiveStatus(e, now)))
    .sort((a, b) => a.position - b.position)
}

/** 칸이 꽉 찼을 때 내려갈 항목(가장 먼저 지정된 것) */
export function willDrop(entries: Entry[], slot: Pick<Entry, 'placement' | 'boardCode' | 'mode'>, now: number): Entry | null {
  const act = activeInSlot(entries, slot, now)
  if (act.length < LIMITS[slot.placement][slot.mode]) return null
  return act.slice().sort((a, b) => a.createdAt - b.createdAt)[0] ?? null
}

export interface DesignateInput {
  postId: number
  placement: Placement
  boardCode: string | null
  mode: Mode
  hours: number
  startsAt?: number
  displayTitle?: string
  notifyAuthor?: boolean
  actor: string
  role: Role
  /** 매니저가 맡은 게시판(서버 managedBoards 와 같음) */
  managedBoards?: string[]
}

export interface DesignateResult {
  ok: boolean
  error?: string
  /** 서버 오류 code 와 같음: not_found · blocked · invalid_hours · board_mismatch · forbidden · duplicate */
  code?: string
  entry?: Entry
  dropped?: Entry
  entries: Entry[]
}

/** 지정. 매니저가 메인에 올리면 「메인 검토 중」 요청이 된다. */
export function designate(entries: Entry[], posts: Post[], input: DesignateInput, now: number, nextId: number): DesignateResult {
  const post = posts.find((p) => p.id === input.postId)
  const fail = (error: string, code: string): DesignateResult => ({ ok: false, error, code, entries })
  if (!post) return fail('글을 찾을 수 없어요', 'not_found')
  const reason = blockReason(post, input.placement)
  if (reason) return fail(reason, 'blocked')
  if (!(input.hours >= 1) || input.hours > MAX_HOURS) return fail(`기간을 1~${MAX_HOURS}시간으로 정해 주세요`, 'invalid_hours')
  const boardCode = input.placement === 'main' ? null : (input.boardCode ?? post.board)
  if (input.placement === 'board' && boardCode !== post.board) return fail('그 게시판의 글이 아니에요', 'board_mismatch')
  if (input.role === 'manager' && input.placement === 'board' && !(input.managedBoards ?? []).includes(boardCode ?? '')) {
    return fail('내 게시판 글만 지정할 수 있어요', 'forbidden')
  }
  const dup = entries.find((e) => e.postId === post.id && e.placement === input.placement && e.boardCode === boardCode
    && ['live', 'scheduled', 'requested'].includes(effectiveStatus(e, now)))
  if (dup && (dup.mode === input.mode || dup.status === 'requested')) return fail('이미 지정된 글이에요', 'duplicate')

  const startsAt = input.startsAt && input.startsAt > now ? input.startsAt : now
  const slot = { placement: input.placement, boardCode, mode: input.mode }
  const requested = input.role === 'manager' && input.placement === 'main'
  let next = entries.slice()
  // 같은 자리에서 방식만 바꾸면(추천 ↔ 고정) 예전 지정은 내린다
  if (dup) next = renumber(next.map((e) => (e.id === dup.id ? { ...e, status: 'removed' as Status, removedReason: '방식을 바꿈' } : e)), dup, now)
  let dropped: Entry | undefined
  if (!requested) {
    const d = willDrop(next, slot, now)
    if (d) {
      dropped = { ...d, status: 'removed', removedReason: '칸이 꽉 차 자동으로 내려감' }
      next = next.map((e) => (e.id === d.id ? dropped! : e))
    }
  }
  const position = activeInSlot(next, slot, now).length + 1
  const entry: Entry = {
    id: nextId,
    postId: post.id,
    placement: input.placement,
    boardCode,
    mode: input.mode,
    position,
    displayTitle: (input.displayTitle ?? '').trim(),
    notifyAuthor: input.notifyAuthor ?? true,
    startsAt,
    endsAt: startsAt + input.hours * HOUR,
    status: requested ? 'requested' : startsAt > now ? 'scheduled' : 'live',
    createdBy: input.actor,
    createdRole: input.role,
    createdAt: now,
  }
  next.push(entry)
  return { ok: true, entry, dropped, entries: renumber(next, slot, now) }
}

/** 칸 안 위치를 1부터 다시 매긴다 */
export function renumber(entries: Entry[], slot: Pick<Entry, 'placement' | 'boardCode' | 'mode'>, now: number): Entry[] {
  const order = activeInSlot(entries, slot, now).map((e) => e.id)
  return entries.map((e) => (order.includes(e.id) ? { ...e, position: order.indexOf(e.id) + 1 } : e))
}

/** 신고·블라인드·삭제가 된 글은 지정에서 자동으로 빠진다 */
export function sweepBlocked(entries: Entry[], posts: Post[], now: number): { entries: Entry[]; removed: Entry[] } {
  const removed: Entry[] = []
  const next = entries.map((e) => {
    if (!['live', 'scheduled', 'requested'].includes(effectiveStatus(e, now))) return e
    const p = posts.find((x) => x.id === e.postId)
    const r = p ? blockReason(p, e.placement) : '삭제된 글'
    if (!r) return e
    const out = { ...e, status: 'removed' as Status, removedReason: `${r}이라 자동 해제` }
    removed.push(out)
    return out
  })
  return { entries: next, removed }
}

/** 사용자 화면이 받는 모양: GET /community/popular */
export function popular(entries: Entry[], posts: Post[], placement: Placement, boardCode: string | null, now: number) {
  const live = entries.filter((e) => e.placement === placement && e.boardCode === (placement === 'main' ? null : boardCode)
    && effectiveStatus(e, now) === 'live')
  const byMode = (m: Mode) => live.filter((e) => e.mode === m).sort((a, b) => a.position - b.position)
    .map((e) => ({ entry: e, post: posts.find((p) => p.id === e.postId)! })).filter((x) => x.post)
  const used = new Set(live.map((e) => e.postId))
  const ranked = posts
    .filter((p) => (placement === 'main' || p.board === boardCode) && !used.has(p.id) && autoEligible(p, placement))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 10)
  return { featured: byMode('featured'), pinned: byMode('pinned'), ranked }
}

export function fmtLeft(endsAt: number, now: number): string {
  const h = Math.max(0, Math.round((endsAt - now) / HOUR))
  if (h >= 48) return `${Math.round(h / 24)}일 남음`
  return `${h}시간 남음`
}
