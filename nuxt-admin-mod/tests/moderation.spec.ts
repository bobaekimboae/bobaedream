import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useModeration, total } from '../app/stores/moderation'
import { useFeatured } from '../app/stores/featured'

beforeEach(() => { setActivePinia(createPinia()) })

describe('신고 처리', () => {
  it('신고가 기준 수에 닿으면 자동으로 가린다', () => {
    const m = useModeration(); m.rules.autoBlindReports = 9
    const r = m.reports.find((x) => x.id === 1)!
    expect(total(r)).toBe(8); expect(r.blinded).toBeFalsy()
    m.receiveReport(1, '개인정보 노출')
    expect(r.blinded).toBe(true)
    expect(useFeatured().logs[0]!.who).toBe('자동')
  })
  it('삭제하면 처리 끝으로 가고 작성자 안내 문구를 돌려준다', () => {
    const m = useModeration()
    const notice = m.removeTarget(2, 'abuse')
    expect(notice).toContain('욕설')
    expect(m.reports.find((x) => x.id === 2)!.status).toBe('done')
    expect(m.openReports.some((x) => x.id === 2)).toBe(false)
  })
  it('스팸 처리는 삭제와 작성자 7일 정지를 한 번에 한다', () => {
    const m = useModeration()
    m.spam(3)
    expect(m.reports.find((x) => x.id === 3)!.status).toBe('done')
    expect(m.sanctions[0]!.member).toBe('광택왕'); expect(m.sanctions[0]!.days).toBe(7)
  })
  it('회사로 넘긴 신고는 처리 대기에서 빠지고 가려진다', () => {
    const m = useModeration(); m.escalate(1)
    const r = m.reports.find((x) => x.id === 1)!
    expect(r.status).toBe('escalated'); expect(r.blinded).toBe(true)
  })
})

describe('권한', () => {
  it('모니터링 담당은 가리기만 되고 삭제·제재는 막힌다', () => {
    const m = useModeration(); m.setRole('monitor')
    expect(() => m.blind(2)).not.toThrow()
    expect(() => m.removeTarget(2, 'abuse')).toThrow(/권한/)
    expect(() => m.sanction({ member: '과속금지', kind: 'warn', reason: 'x' })).toThrow(/권한/)
  })
  it('게시판 운영자는 자기 게시판 신고만 보고, 제재도 자기 게시판 한정이다', () => {
    const m = useModeration(); m.setRole('board', 'blackbox')
    expect(m.openReports.every((r) => r.board === 'blackbox')).toBe(true)
    expect(() => m.removeTarget(1, 'privacy')).toThrow(/권한/) // 자유 게시판 글
    expect(() => m.sanction({ member: '과속금지', kind: 'warn', reason: 'x', scope: 'site' })).toThrow(/자기 게시판/)
    expect(() => m.sanction({ member: '과속금지', kind: 'warn', reason: 'x', scope: 'blackbox', board: 'blackbox' })).not.toThrow()
  })
  it('영구 정지는 총괄 관리자만 한다', () => {
    const m = useModeration(); m.setRole('board', 'free')
    expect(() => m.sanction({ member: '달리는곰', kind: 'ban', reason: 'x', scope: 'free', board: 'free' })).toThrow(/권한/)
  })
  it('운영진끼리는 제재할 수 없다', () => {
    const m = useModeration()
    expect(() => m.sanction({ member: '이운영', kind: 'warn', reason: 'x' })).toThrow(/운영진/)
  })
})

describe('제재', () => {
  it('지난 제재 수로 다음 단계를 추천한다(경고 → 7일 → 30일)', () => {
    const m = useModeration()
    expect(m.nextStep('달리는곰').label).toBe('경고')
    expect(m.nextStep('과속금지').label).toBe('7일 정지')
    expect(m.nextStep('광택왕').label).toBe('7일 정지')
  })
  it('경고가 기준 수만큼 쌓이면 자동 7일 정지', () => {
    const m = useModeration(); m.rules.warnsToMute = 2
    m.sanction({ member: '과속금지', kind: 'warn', reason: '욕설·비하' })
    const s = m.activeSanction('과속금지')!
    expect(s.kind).toBe('mute'); expect(s.by).toBe('자동'); expect(s.days).toBe(7)
  })
  it('기간 정지는 고른 기간 뒤 끝나는 시각을 저장하고, 해제하면 제재 중이 아니다', () => {
    const m = useModeration()
    m.sanction({ member: '달리는곰', kind: 'mute', days: 30, reason: 'x', note: '반복', message: '안내' })
    const s = m.activeSanction('달리는곰')!
    expect(Math.round((new Date(s.until!).getTime() - Date.now()) / 86_400_000)).toBe(30)
    expect(s.note).toBe('반복')
    m.lift(s.id); expect(m.activeSanction('달리는곰')).toBeUndefined()
  })
  it('없는 기간은 거절한다', () => {
    const m = useModeration()
    expect(() => m.sanction({ member: '달리는곰', kind: 'mute', days: 2, reason: 'x' })).toThrow(/기간/)
  })
  it('이의제기를 받아들이면 제재가 풀리고, 답변 없이는 처리할 수 없다', () => {
    const m = useModeration()
    expect(() => m.answerAppeal(1, true, '')).toThrow(/답변/)
    m.answerAppeal(1, true, '지도 링크 확인했어요')
    expect(m.sanctions.find((x) => x.id === 2)!.lifted).toBe(true)
    expect(m.appeals[0]!.status).toBe('accepted')
  })
})

describe('금칙어', () => {
  it('가장 센 처리를 고르고, 가리기 단어는 별표로 바꾼다', () => {
    const m = useModeration()
    expect(m.checkText('정상 글').action).toBe('ok')
    const a = m.checkText('ㅂㅅ 같은 카톡문의')
    expect(a.action).toBe('review'); expect(a.masked).toContain('**')
    expect(m.checkText('대출상담 카톡문의').action).toBe('block')
  })
  it('같은 단어는 두 번 넣을 수 없다', () => {
    const m = useModeration()
    expect(() => m.addWord('ㅂㅅ', 'block')).toThrow(/이미/)
  })
})

describe('되돌리기', () => {
  it('가장 최근 작업만 되돌리고, 기록에 남는다', () => {
    const m = useModeration(); const f = useFeatured()
    m.removeTarget(2, 'abuse'); const first = m.undo!.id
    m.dismiss(4); const last = m.undo!.id
    expect(() => m.revert(first)).toThrow(/최근/)
    m.revert(last)
    expect(m.reports.find((x) => x.id === 4)!.status).toBe('open')
    expect(m.reports.find((x) => x.id === 2)!.status).toBe('done')
    expect(f.logs[0]!.text).toMatch(/^되돌림/)
  })
  it('스팸 처리는 삭제와 정지를 함께 되돌린다', () => {
    const m = useModeration(); const n = m.sanctions.length
    m.spam(3); m.revert(m.undo!.id)
    expect(m.reports.find((x) => x.id === 3)!.status).toBe('open')
    expect(m.sanctions.length).toBe(n)
  })
})
