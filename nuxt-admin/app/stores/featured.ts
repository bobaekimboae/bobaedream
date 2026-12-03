// 인기글 지정 저장소. 지금은 이 브라우저(localStorage)에만 저장하는 목업이다.
// Laravel 연결 때 각 동작을 명세의 API로 바꾼다:
// add → POST /admin/featured · remove → DELETE /admin/featured/{id} · update → PATCH · move → PUT /admin/featured/reorder
// approve/reject → POST /admin/featured/{id}/approve|reject · popular → GET /community/popular · tick → 1분 스케줄러
import { defineStore } from 'pinia'
import {
  designate, effectiveStatus, renumber, sweepBlocked, popular as popularOf, willDrop,
  type DesignateInput, type Entry, type LogItem, type Placement, type Post, type Role, type Status,
} from '~/lib/featured'
import { POSTS, BOARDS, seedEntries } from '~/lib/mock'

const KEY = 'bbm-admin-featured-v1'

interface Persisted { entries: Entry[]; logs: LogItem[]; posts: Post[]; nextId: number }

function load(): Persisted | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Persisted) : null
  } catch { return null }
}

export const useFeaturedStore = defineStore('featured', {
  state: () => ({
    entries: [] as Entry[],
    logs: [] as LogItem[],
    posts: POSTS.map((p) => ({ ...p, flags: p.flags ? [...p.flags] : [] })) as Post[],
    boards: BOARDS,
    nextId: 100,
    now: Date.now(),
    role: 'staff' as Role,
    managerBoard: 'blackbox',
    ready: false,
  }),
  getters: {
    actor(s): string { return s.role === 'staff' ? '운영팀 김보배' : `${s.boards.find((b) => b.code === s.managerBoard)?.name ?? ''} 매니저` },
    postById: (s) => (id: number) => s.posts.find((p) => p.id === id),
    boardName: (s) => (code: string | null) => (code ? s.boards.find((b) => b.code === code)?.name ?? code : '메인'),
    statusOf: (s) => (e: Entry): Status => effectiveStatus(e, s.now),
    requests(s): Entry[] { return s.entries.filter((e) => e.status === 'requested') },
  },
  actions: {
    init() {
      if (this.ready) return
      const saved = typeof window !== 'undefined' ? load() : null
      this.now = Date.now()
      if (saved) {
        this.entries = saved.entries; this.logs = saved.logs; this.posts = saved.posts; this.nextId = saved.nextId
      } else {
        this.entries = seedEntries(this.now)
        this.log('예시 데이터', '화면 확인용 예시 지정 6건을 넣었어요')
      }
      this.ready = true
      this.tick()
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify({ entries: this.entries, logs: this.logs, posts: this.posts, nextId: this.nextId })) } catch { /* 저장 실패해도 화면은 동작 */ }
    },
    /** 1분마다 실행되는 스케줄러 자리: 예약 시작·기간 끝·신고 글 자동 해제 */
    tick() {
      this.now = Date.now()
      const { entries, removed } = sweepBlocked(this.entries, this.posts, this.now)
      if (removed.length) {
        this.entries = entries
        removed.forEach((e) => this.log('자동 해제', `#${e.postId} ${e.removedReason} · 지정한 ${e.createdBy}에게 알림`))
      }
      this.save()
    },
    log(action: string, detail: string) {
      this.logs.unshift({ id: Date.now() + Math.random(), at: Date.now(), actor: this.role === 'staff' ? '운영팀 김보배' : this.actor, action, detail })
      this.logs = this.logs.slice(0, 300)
    },
    preview(input: Omit<DesignateInput, 'actor' | 'role'>) {
      const boardCode = input.placement === 'main' ? null : (input.boardCode ?? this.postById(input.postId)?.board ?? null)
      if (this.role === 'manager' && input.placement === 'main') return null
      return willDrop(this.entries, { placement: input.placement, boardCode, mode: input.mode }, this.now)
    },
    add(input: Omit<DesignateInput, 'actor' | 'role'>) {
      this.now = Date.now()
      const r = designate(this.entries, this.posts, { ...input, actor: this.actor, role: this.role, managedBoards: [this.managerBoard] }, this.now, this.nextId)
      if (!r.ok || !r.entry) return r
      this.nextId += 1
      this.entries = r.entries
      const where = this.boardName(r.entry.boardCode)
      if (r.entry.status === 'requested') this.log('메인 요청', `#${r.entry.postId}를 메인 인기글 후보로 보냈어요`)
      else this.log('지정', `${where} · ${r.entry.mode === 'featured' ? '운영자 추천' : '순위 고정'} · #${r.entry.postId}${r.entry.notifyAuthor ? ' · 글쓴이 알림' : ''}`)
      if (r.dropped) this.log('자동 내림', `${where} 칸이 꽉 차 #${r.dropped.postId}가 내려갔어요`)
      this.save()
      return r
    },
    remove(id: number, reason = '관리자가 해제') {
      const e = this.entries.find((x) => x.id === id)
      if (!e) return
      this.entries = renumber(this.entries.map((x) => (x.id === id ? { ...x, status: 'removed' as Status, removedReason: reason } : x)), e, this.now)
      this.log('해제', `${this.boardName(e.boardCode)} · #${e.postId} · ${reason}`)
      this.save()
      return e
    },
    restore(entry: Entry) {
      this.entries = renumber(this.entries.map((x) => (x.id === entry.id ? { ...entry } : x)), entry, this.now)
      this.log('되돌림', `#${entry.postId} 해제를 되돌렸어요`)
      this.save()
    },
    update(id: number, patch: Partial<Pick<Entry, 'displayTitle' | 'endsAt' | 'notifyAuthor'>>) {
      this.entries = this.entries.map((x) => (x.id === id ? { ...x, ...patch } : x))
      const e = this.entries.find((x) => x.id === id)
      if (e) this.log('수정', `#${e.postId} 지정 내용을 바꿨어요`)
      this.save()
    },
    move(id: number, dir: -1 | 1) {
      const e = this.entries.find((x) => x.id === id)
      if (!e) return
      const list = this.entries.filter((x) => x.placement === e.placement && x.boardCode === e.boardCode && x.mode === e.mode
        && ['live', 'scheduled'].includes(effectiveStatus(x, this.now))).sort((a, b) => a.position - b.position)
      const i = list.findIndex((x) => x.id === id)
      const j = i + dir
      if (j < 0 || j >= list.length) return
      const a = list[i]!, b = list[j]!
      this.entries = this.entries.map((x) => (x.id === a.id ? { ...x, position: b.position } : x.id === b.id ? { ...x, position: a.position } : x))
      this.log('순서 변경', `${this.boardName(e.boardCode)} · #${a.postId} ${dir < 0 ? '위로' : '아래로'}`)
      this.save()
    },
    /** 끌어서 놓은 순서 그대로(서버 PUT /admin/featured/reorder 와 같은 동작) */
    reorder(ids: number[]) {
      const pos = new Map(ids.map((id, i) => [id, i + 1]))
      this.entries = this.entries.map((x) => (pos.has(x.id) ? { ...x, position: pos.get(x.id)! } : x))
      const first = this.entries.find((x) => x.id === ids[0])
      if (first) this.log('순서 변경', `${this.boardName(first.boardCode)} · 끌어서 순서를 바꿨어요`)
      this.save()
    },
    approve(id: number) {
      const e = this.entries.find((x) => x.id === id)
      if (!e || e.status !== 'requested') return { ok: false, error: '요청을 찾을 수 없어요' }
      const rest = this.entries.filter((x) => x.id !== id)
      const hours = Math.max(1, Math.round((e.endsAt - e.startsAt) / 3_600_000))
      const prevRole = this.role
      this.role = 'staff'
      const r = designate(rest, this.posts, { postId: e.postId, placement: 'main', boardCode: null, mode: e.mode, hours, displayTitle: e.displayTitle, notifyAuthor: e.notifyAuthor, actor: '운영팀 김보배', role: 'staff' }, Date.now(), e.id)
      this.role = prevRole
      if (!r.ok || !r.entry) return r
      this.entries = r.entries.map((x) => (x.id === e.id ? { ...x, createdBy: e.createdBy, createdRole: e.createdRole, reviewedBy: '운영팀 김보배' } : x))
      this.log('승인', `메인 요청 #${e.postId} 승인 (요청: ${e.createdBy})`)
      if (r.dropped) this.log('자동 내림', `메인 칸이 꽉 차 #${r.dropped.postId}가 내려갔어요`)
      this.save()
      return r
    },
    reject(id: number, reason = '') {
      this.entries = this.entries.map((x) => (x.id === id ? { ...x, status: 'rejected' as Status, reviewedBy: '운영팀 김보배', removedReason: reason || undefined } : x))
      const e = this.entries.find((x) => x.id === id)
      if (e) this.log('반려', `메인 요청 #${e.postId} 반려${reason ? ` · 이유: ${reason}` : ''} · ${e.createdBy}에게 알림`)
      this.save()
    },
    setFlag(postId: number, flag: 'report' | 'blind', on: boolean) {
      this.posts = this.posts.map((p) => (p.id === postId ? { ...p, flags: on ? [...new Set([...(p.flags ?? []), flag])] : (p.flags ?? []).filter((f) => f !== flag) } : p))
      this.log(on ? '신고 접수' : '신고 해제', `#${postId} ${flag === 'report' ? '신고 처리 중' : '블라인드'} ${on ? '표시' : '해제'}`)
      this.tick()
    },
    reset() {
      try { localStorage.removeItem(KEY) } catch { /* noop */ }
      this.ready = false
      this.posts = POSTS.map((p) => ({ ...p, flags: p.flags ? [...p.flags] : [] }))
      this.logs = []
      this.nextId = 100
      this.init()
    },
    popular(placement: Placement, boardCode: string | null) {
      this.now = Date.now()
      return popularOf(this.entries, this.posts, placement, boardCode, this.now)
    },
  },
})
