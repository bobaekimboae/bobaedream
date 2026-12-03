import { describe, expect, it } from 'vitest'
import { activeInSlot, autoEligible, designate, effectiveStatus, HOUR, popular, score, sweepBlocked, type Entry } from '../app/lib/featured'
import { POSTS, seedEntries } from '../app/lib/mock'

const now = 1_800_000_000_000
const base = { mode: 'featured' as const, hours: 24, actor: '운영팀', role: 'staff' as const }

describe('인기글 지정 규칙', () => {
  it('점수는 24시간마다 절반', () => {
    const p = { ...POSTS[0]!, like: 100, cmt: 0, view: 0, hoursAgo: 24 }
    expect(score(p)).toBe(150)
  })

  it('메인 운영자 추천은 3칸, 넘치면 가장 오래된 것이 내려감', () => {
    let entries: Entry[] = []
    const ids = [102, 103, 106, 107]
    ids.forEach((postId, i) => {
      const r = designate(entries, POSTS, { ...base, postId, placement: 'main', boardCode: null }, now + i, i + 1)
      expect(r.ok).toBe(true)
      entries = r.entries
      if (i === 3) expect(r.dropped?.postId).toBe(102)
    })
    expect(activeInSlot(entries, { placement: 'main', boardCode: null, mode: 'featured' }, now + 10)).toHaveLength(3)
  })

  it('신고 중인 글·성인 글(메인)은 지정 불가', () => {
    expect(designate([], POSTS, { ...base, postId: 111, placement: 'board', boardCode: 'import' }, now, 1).error).toContain('신고')
    expect(designate([], POSTS, { ...base, postId: 114, placement: 'main', boardCode: null }, now, 1).ok).toBe(false)
    expect(designate([], POSTS, { ...base, postId: 114, placement: 'board', boardCode: 'after' }, now, 1).ok).toBe(true)
  })

  it('매니저가 메인에 올리면 검토 요청이 되고, 다른 게시판은 못 건드림', () => {
    const r = designate([], POSTS, { ...base, role: 'manager', postId: 101, placement: 'main', boardCode: null }, now, 1)
    expect(r.entry?.status).toBe('requested')
    const r2 = designate([], POSTS, { ...base, role: 'manager', postId: 101, placement: 'board', boardCode: 'free' }, now, 2)
    expect(r2.ok).toBe(false)
  })

  it('같은 자리에서 추천 → 고정으로 바꾸면 예전 지정은 내려감', () => {
    const a = designate([], POSTS, { ...base, postId: 103, placement: 'board', boardCode: 'blackbox' }, now, 1)
    const b = designate(a.entries, POSTS, { ...base, mode: 'pinned', postId: 103, placement: 'board', boardCode: 'blackbox' }, now + 1, 2)
    expect(b.ok).toBe(true)
    expect(b.entries.find((e) => e.id === 1)?.status).toBe('removed')
    expect(designate(b.entries, POSTS, { ...base, mode: 'pinned', postId: 103, placement: 'board', boardCode: 'blackbox' }, now + 2, 3).ok).toBe(false)
  })

  it('예약 → 노출 중 → 기간 끝남', () => {
    const r = designate([], POSTS, { ...base, postId: 101, placement: 'main', boardCode: null, startsAt: now + HOUR }, now, 1)
    const e = r.entry!
    expect(effectiveStatus(e, now)).toBe('scheduled')
    expect(effectiveStatus(e, now + 2 * HOUR)).toBe('live')
    expect(effectiveStatus(e, now + 30 * HOUR)).toBe('ended')
  })

  it('신고가 들어오면 자동 해제', () => {
    const entries = seedEntries(now)
    const posts = POSTS.map((p) => (p.id === 101 ? { ...p, flags: ['report' as const] } : p))
    const { removed } = sweepBlocked(entries, posts, now)
    expect(removed.map((e) => e.postId)).toContain(101)
  })

  it('메인 자동 순위는 정치·성인·지정된 글을 뺀다', () => {
    const entries = seedEntries(now)
    const res = popular(entries, POSTS, 'main', null, now)
    const ids = res.ranked.map((p) => p.id)
    expect(ids).not.toContain(113)
    expect(ids).not.toContain(114)
    expect(ids).not.toContain(101)
    expect(autoEligible(POSTS.find((p) => p.id === 113)!, 'board')).toBe(true)
    expect(res.pinned[0]?.post.id).toBe(106)
  })
})
