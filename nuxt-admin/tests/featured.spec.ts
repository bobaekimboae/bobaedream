// 인기글 지정 규칙 시험 (기획 문서의 규칙 = 받아들이는 기준)
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { LIMITS, statusOf, useFeatured } from '../app/stores/featured'

const HOUR = 3600_000
let base = 0
function fresh() { setActivePinia(createPinia()); const s = useFeatured(); s.now = Date.now(); return s }
const later = (h: number) => new Date(Date.now() + h * HOUR).toISOString()

beforeEach(() => { vi.useFakeTimers(); base = Date.now(); vi.setSystemTime(base) })
afterEach(() => { vi.useRealTimers() })

describe('칸 수', () => {
  it('기준 칸 수: 메인 추천 1 · 고정 2, 게시판 추천 6 · 고정 2', () => {
    expect(LIMITS).toEqual({ main: { featured: 1, pinned: 2 }, board: { featured: 6, pinned: 2 } })
  })
  it('예약은 칸을 차지하지 않는다', () => {
    const s = fresh()
    expect(s.used('main', null, 'featured')).toBe(1) // 노출 중 1 + 예약 1
  })
  it('칸이 차면 지정 전에 가장 먼저 끝나는 글을 알려 준다', () => {
    const s = fresh()
    const out = s.willReplace('main', null, 'featured', new Date().toISOString())
    expect(out?.postId).toBe(101)
  })
  it('칸이 찬 상태로 지정하면 가장 먼저 끝나는 글이 내려가고 칸 수를 넘지 않는다', () => {
    const s = fresh()
    s.add({ postId: 103, placements: [{ placement: 'main', board: null }], mode: 'featured', hours: 24 })
    expect(s.used('main', null, 'featured')).toBe(1)
    const old = s.items.find((f) => f.postId === 101 && f.placement === 'main')!
    expect(old.removedReason).toBe('replaced')
    expect(s.logs.some((l) => l.text.includes('칸이 차서 내림'))).toBe(true)
  })
  it('예약 시작 시각에 칸이 차 있으면 예약을 막는다', () => {
    const s = fresh() // 메인 추천 101 이 19시간 뒤까지 노출 중
    expect(() => s.add({ postId: 103, placements: [{ placement: 'main', board: null }], mode: 'featured', hours: 24, startsAt: later(5) }))
      .toThrow('예약 시작 시각')
  })
  it('예약 시작 시각에 칸이 비어 있으면 예약된다', () => {
    const s = fresh()
    s.add({ postId: 105, placements: [{ placement: 'board', board: 'info' }], mode: 'featured', hours: 24, startsAt: later(5) })
    const f = s.items.find((x) => x.postId === 105)!
    expect(statusOf(f, Date.now())).toBe('scheduled')
  })
})

describe('지정 막기', () => {
  it('후방주의 글은 메인에 지정할 수 없다', () => {
    const s = fresh()
    expect(() => s.add({ postId: 111, placements: [{ placement: 'main', board: null }], mode: 'featured', hours: 24 })).toThrow('후방주의')
  })
  it('후방주의 글도 자기 게시판에는 지정할 수 있다', () => {
    const s = fresh()
    s.add({ postId: 111, placements: [{ placement: 'board', board: 'adult' }], mode: 'featured', hours: 24 })
    expect(s.used('board', 'adult', 'featured')).toBe(1)
  })
  it('이미 지정된 글은 같은 자리에 다시 지정할 수 없다', () => {
    const s = fresh()
    expect(() => s.add({ postId: 101, placements: [{ placement: 'main', board: null }], mode: 'pinned', hours: 24 })).toThrow('이미')
  })
  it('없는 글은 지정할 수 없다', () => {
    const s = fresh()
    expect(() => s.add({ postId: 9999, placements: [{ placement: 'board', board: 'free' }], mode: 'featured', hours: 24 })).toThrow('찾을 수 없')
  })
  it('메인과 게시판에 한 번에 지정하면 두 줄이 생긴다', () => {
    const s = fresh()
    const n = s.items.length
    s.add({ postId: 103, placements: [{ placement: 'main', board: null }, { placement: 'board', board: 'free' }], mode: 'featured', hours: 72 })
    expect(s.items.length).toBe(n + 2)
  })
})

describe('기간 · 자동 종료', () => {
  it('끝나는 시각 = 시작 + 기간', () => {
    const s = fresh()
    s.add({ postId: 105, placements: [{ placement: 'board', board: 'info' }], mode: 'featured', hours: 72 })
    const f = s.items.find((x) => x.postId === 105)!
    expect(new Date(f.endsAt).getTime() - new Date(f.startsAt).getTime()).toBe(72 * HOUR)
  })
  it('기간이 지나면 자동으로 종료되고 「자동」으로 기록된다', () => {
    const s = fresh()
    vi.setSystemTime(base + 20 * HOUR) // 101(19시간 뒤 종료) 지남
    s.tick()
    const f = s.items.find((x) => x.id === 1)!
    expect(statusOf(f, Date.now())).toBe('ended')
    expect(s.logs.some((l) => l.who === '자동' && l.text.includes('기간 종료'))).toBe(true)
  })
  it('자동 종료 기록은 한 번만 남는다', () => {
    const s = fresh()
    vi.setSystemTime(base + 20 * HOUR)
    s.tick(); s.tick()
    expect(s.logs.filter((l) => l.who === '자동' && l.text.includes('고속도로')).length).toBe(1)
  })
  it('예약은 시작 시각이 되면 노출 중이 된다', () => {
    const s = fresh()
    const f = s.items.find((x) => x.id === 3)!
    expect(statusOf(f, Date.now())).toBe('scheduled')
    vi.setSystemTime(base + 35 * HOUR)
    expect(statusOf(f, Date.now())).toBe('live')
  })
  it('기간 연장은 끝나는 시각을 늘린다', () => {
    const s = fresh()
    const f = s.items.find((x) => x.id === 1)!
    const before = new Date(f.endsAt).getTime()
    s.extend(1, 24)
    expect(new Date(f.endsAt).getTime()).toBe(before + 24 * HOUR)
  })
})

describe('내리기 · 순서', () => {
  it('내리면 칸이 비고 기록이 남는다', () => {
    const s = fresh()
    s.remove(1)
    expect(s.used('main', null, 'featured')).toBe(0)
    expect(s.logs[0]!.text).toContain('내림')
  })
  it('같은 방식 안에서만 순서를 바꾼다', () => {
    const s = fresh()
    s.add({ postId: 103, placements: [{ placement: 'main', board: null }], mode: 'pinned', hours: 24 })
    const pins = () => s.slotItems('main', null).filter((f) => f.mode === 'pinned' && statusOf(f, Date.now()) === 'live').sort((a, b) => a.position - b.position).map((f) => f.postId)
    const first = pins()
    const second = s.items.find((f) => f.postId === first[1] && f.mode === 'pinned' && !f.removed)!
    s.move(second.id, -1)
    expect(pins()).toEqual([first[1], first[0]])
  })
})

describe('저장소 독립', () => {
  it('새로 연 저장소는 이전 시험의 변경이 섞이지 않은 샘플 그대로다', () => {
    const a = fresh(); a.remove(1)
    const b = fresh()
    expect(b.items.find((x) => x.id === 1)!.removed).toBeFalsy()
  })
})
