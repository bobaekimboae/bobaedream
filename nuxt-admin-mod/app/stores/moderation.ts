import { defineStore } from 'pinia'
import { BOARDS, useFeatured } from './featured'

// 신고 처리 · 회원 제재 · 금칙어 · 이의제기 · 운영자 권한.
// 참고(커뮤니티 관리자 전수조사): 레딧 신고 큐·삭제 사유·임시 정지, 디스코스 금칙어(막기/검토/가리기)·신뢰 등급,
// 네이버 카페 활동 정지 기간·클린봇, 디시 매니저 권한 분리, 페이스북 그룹 회원 경고(누적 시 정지).
// 지금은 이 브라우저(localStorage)에 저장. 서버 계약(예정): /api/community/admin/{reports,sanctions,words,appeals,roles}

export type Role = 'super' | 'board' | 'monitor'
export const ROLE_LABEL: Record<Role, string> = { super: '총괄 관리자', board: '게시판 운영자', monitor: '모니터링 담당' }
export type Perm = 'featured' | 'report' | 'blind' | 'delete' | 'sanction' | 'ban' | 'words' | 'roles' | 'appeal' | 'settings'
export const PERM_LABEL: Record<Perm, string> = {
  featured: '인기글 지정', report: '신고 보기', blind: '글 가리기', delete: '글 삭제', sanction: '경고·기간 정지',
  ban: '영구 정지', words: '금칙어 관리', roles: '운영자 권한 관리', appeal: '이의제기 처리', settings: '자동 기준 설정',
}
export const ROLE_PERMS: Record<Role, Perm[]> = {
  super: ['featured', 'report', 'blind', 'delete', 'sanction', 'ban', 'words', 'roles', 'appeal', 'settings'],
  board: ['featured', 'report', 'blind', 'delete', 'sanction'], // 자기 게시판만
  monitor: ['report', 'blind'], // 신고 보기 + 임시 가리기만, 삭제·제재는 위로 올림
}

export type ReportStatus = 'open' | 'done' | 'dismissed' | 'escalated'
export interface Report {
  id: number; target: 'post' | 'comment'; postId: number; board: string; excerpt: string; author: string
  reasons: Record<string, number>; firstAt: string; status: ReportStatus; blinded?: boolean; result?: string; handledBy?: string
}
export const REPORT_REASONS = ['욕설·비하', '음란·선정', '광고·도배', '개인정보 노출', '허위 사실', '저작권 침해', '불법촬영물', '기타']
// 운영진 혼자 판단하지 않고 회사(법무·고객센터)로 넘길 사유(X 커뮤니티: 커뮤니티 규칙 위반 ↔ 서비스 전체 규칙 위반 분리)
export const LEGAL_REASONS = ['개인정보 노출', '저작권 침해', '불법촬영물']
// 삭제 사유: 고르면 작성자에게 가는 안내 문구가 같이 만들어진다(레딧 Removal reasons 방식)
export const REMOVAL_REASONS = [
  { key: 'abuse', label: '욕설·비하', notice: '다른 회원을 비하하거나 욕설이 담긴 글은 운영 원칙에 따라 삭제했어요.' },
  { key: 'ad', label: '광고·도배', notice: '허가받지 않은 광고 또는 같은 내용의 반복 게시로 삭제했어요.' },
  { key: 'privacy', label: '개인정보 노출', notice: '차량번호·전화번호·얼굴 등 개인정보가 드러나 삭제했어요. 가린 뒤 다시 올려 주세요.' },
  { key: 'adult', label: '음란·선정', notice: '음란·선정적인 내용은 후방주의 게시판에도 올릴 수 없어요.' },
  { key: 'board', label: '게시판 성격과 다름', notice: '게시판 성격에 맞지 않아 삭제했어요. 알맞은 게시판에 다시 올려 주세요.' },
]

export type SanctionKind = 'warn' | 'mute' | 'ban'
export const SANCTION_DAYS = [1, 3, 7, 30, 90, 180, 365] // 글쓰기·댓글 정지 기간(일)
// 누적 단계표(클리앙 이용제한 기준: 주의 → 7일 → 30일 → 90일 → 180일 → 1년). 제재 창에서 다음 단계를 추천한다
export const LADDER: { kind: SanctionKind; days?: number; label: string }[] = [
  { kind: 'warn', label: '경고' }, { kind: 'mute', days: 7, label: '7일 정지' }, { kind: 'mute', days: 30, label: '30일 정지' },
  { kind: 'mute', days: 90, label: '90일 정지' }, { kind: 'mute', days: 180, label: '180일 정지' }, { kind: 'mute', days: 365, label: '1년 정지' },
  { kind: 'ban', label: '영구 정지' },
]
// scope: 'site' = 사이트 전체, 게시판 키 = 그 게시판에서만 글쓰기 제한(디시 갤러리 단위 접근 제한 방식)
// note = 운영진끼리만 보는 메모, message = 회원에게 가는 안내(레딧 밴 입력 4칸: 사유·기간·내부 메모·안내)
export interface Sanction { id: number; member: string; kind: SanctionKind; days?: number; reason: string; at: string; until?: string; by: string; lifted?: boolean; scope?: string; note?: string; message?: string }
export interface Member { name: string; joinedAt: string; posts: number; level: string }
export interface Appeal { id: number; sanctionId: number; member: string; text: string; at: string; status: 'open' | 'accepted' | 'rejected'; answer?: string }

export type WordAction = 'block' | 'review' | 'mask'
export const WORD_ACTION_LABEL: Record<WordAction, string> = { block: '등록 막기', review: '검토 대기', mask: '***로 가리기' }
export interface Word { word: string; action: WordAction }

export interface Rules {
  autoBlindReports: number   // 같은 글 신고가 이 수 이상이면 운영자 확인 전까지 자동 가리기(0=끔)
  warnsToMute: number         // 경고가 이 수만큼 쌓이면 자동 7일 정지(0=끔)
  hotLikes: number            // 자동 인기글 후보: 추천 수
  hotHours: number            // 자동 인기글 후보: 올린 지 이 시간 안
}

const KEY = 'bbm-admin-moderation-v1'
const h = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()

const SAMPLE_REPORTS: Report[] = [
  { id: 1, target: 'post', postId: 103, board: 'free', excerpt: '주차장 문콕 가해 차량 찾았습니다 (후기) — 차량번호 그대로 공개', author: '달리는곰', reasons: { '개인정보 노출': 7, '허위 사실': 1 }, firstAt: h(-3), status: 'open' },
  { id: 2, target: 'comment', postId: 101, board: 'blackbox', excerpt: '이런 사람은 면허 뺏어야지 ㅂㅅ같은…', author: '과속금지', reasons: { '욕설·비하': 4 }, firstAt: h(-1), status: 'open' },
  { id: 3, target: 'post', postId: 110, board: 'free', excerpt: '세차장 추천 부탁드립니다 (수원) — 링크 3개', author: '광택왕', reasons: { '광고·도배': 12 }, firstAt: h(-6), status: 'open', blinded: true },
  { id: 4, target: 'comment', postId: 102, board: 'car', excerpt: '그 정비소 사기꾼이에요 다들 가지 마세요', author: '정비몰라', reasons: { '허위 사실': 2 }, firstAt: h(-9), status: 'open' },
  { id: 5, target: 'post', postId: 111, board: 'adult', excerpt: '[후방주의] 튜닝카 쇼 사진 모음', author: '튜닝러', reasons: { '음란·선정': 3 }, firstAt: h(-30), status: 'dismissed', result: '기각 — 후방주의 게시판 기준 안', handledBy: '이운영' },
]
const SAMPLE_MEMBERS: Member[] = [
  { name: '달리는곰', joinedAt: '2019-04-02', posts: 812, level: '우수' },
  { name: '과속금지', joinedAt: '2024-11-20', posts: 54, level: '일반' },
  { name: '광택왕', joinedAt: '2026-11-30', posts: 9, level: '새내기' },
  { name: '정비몰라', joinedAt: '2023-01-15', posts: 230, level: '일반' },
  { name: '튜닝러', joinedAt: '2021-07-07', posts: 1402, level: '우수' },
]
const SAMPLE_SANCTIONS: Sanction[] = [
  { id: 1, member: '과속금지', kind: 'warn', reason: '욕설·비하', at: h(-200), by: '이운영' },
  { id: 2, member: '광택왕', kind: 'mute', days: 3, reason: '광고·도배', at: h(-20), until: h(52), by: '김보배' },
]
const SAMPLE_APPEALS: Appeal[] = [
  { id: 1, sanctionId: 2, member: '광택왕', text: '세차장 정보 공유였고 광고 아닙니다. 링크는 지도 링크예요.', at: h(-10), status: 'open' },
]
const SAMPLE_WORDS: Word[] = [
  { word: 'ㅂㅅ', action: 'mask' }, { word: '카톡문의', action: 'review' }, { word: '대출상담', action: 'block' },
]
// 운영진 계정: 서로 제재할 수 없다(동급·상위 보호, 다음 카페·레딧·티에바 공통 규칙). 운영자를 제재하려면 먼저 권한을 해제
export const OPERATORS: Record<string, Role> = { '김보배': 'super', '이운영': 'board' }
const SAMPLE_RULES: Rules = { autoBlindReports: 10, warnsToMute: 3, hotLikes: 300, hotHours: 48 }
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

export const useModeration = defineStore('moderation', {
  state: () => ({
    role: 'super' as Role, myBoard: 'blackbox',
    reports: clone(SAMPLE_REPORTS), members: clone(SAMPLE_MEMBERS), sanctions: clone(SAMPLE_SANCTIONS),
    appeals: clone(SAMPLE_APPEALS), words: clone(SAMPLE_WORDS), rules: clone(SAMPLE_RULES), nextId: 100,
    undo: null as null | { id: number; snap: string; text: string },
  }),
  getters: {
    can: (s) => (perm: Perm, board?: string) => ROLE_PERMS[s.role].includes(perm) && (s.role !== 'board' || !board || board === s.myBoard),
    openReports: (s) => s.reports.filter((r) => r.status === 'open' && (s.role !== 'board' || r.board === s.myBoard))
      .sort((a, b) => total(b) - total(a)),
    activeSanction: (s) => (member: string, now = Date.now()) => s.sanctions.find((x) => x.member === member && !x.lifted && (x.kind === 'ban' || (x.kind === 'mute' && x.until && new Date(x.until).getTime() > now))),
    /** 지난 제재 수로 다음 단계를 추천(해제된 제재는 세지 않음) */
    nextStep: (s) => (member: string) => LADDER[Math.min(s.sanctions.filter((x) => x.member === member && !x.lifted && x.by !== '자동').length, LADDER.length - 1)]!,
    warnCount: (s) => (member: string) => s.sanctions.filter((x) => x.member === member && x.kind === 'warn' && !x.lifted).length,
  },
  actions: {
    load() {
      try { const raw = localStorage.getItem(KEY); if (raw) Object.assign(this, JSON.parse(raw)) } catch { /* 샘플로 시작 */ }
    },
    save() {
      try {
        const { role, myBoard, reports, members, sanctions, appeals, words, rules, nextId, undo } = this
        localStorage.setItem(KEY, JSON.stringify({ role, myBoard, reports, members, sanctions, appeals, words, rules, nextId, undo }))
      } catch { /* 무시 */ }
    },
    snapshot() { const { reports, sanctions, appeals, words, rules } = this; return JSON.stringify({ reports, sanctions, appeals, words, rules }) },
    /** 작업 기록 + 되돌리기(가장 최근 운영 작업 1건, 페이스북 그룹 활동 기록 「되돌리기」 방식). before = 바꾸기 전 상태 */
    audit(text: string, before?: string) {
      const f = useFeatured(); const id = Math.max(Date.now(), (this.undo?.id ?? 0) + 1) // 같은 밀리초에 두 작업이 와도 겹치지 않게
      if (before) this.undo = { id, snap: before, text }
      f.log(`[${ROLE_LABEL[this.role]}] ${text}`, f.me, before ? id : undefined); f.save()
    },
    revert(id: number) {
      if (!this.undo || this.undo.id !== id) throw new Error('가장 최근 작업만 되돌릴 수 있어요')
      Object.assign(this, JSON.parse(this.undo.snap))
      const text = this.undo.text; this.undo = null
      useFeatured().log(`되돌림 — ${text}`); useFeatured().save(); this.save()
    },
    need(perm: Perm, board?: string) { if (!this.can(perm, board)) throw new Error(`${ROLE_LABEL[this.role]} 권한으로는 「${PERM_LABEL[perm]}」을 할 수 없어요`) },
    setRole(r: Role, board?: string) { this.role = r; if (board) this.myBoard = board; this.save() },

    /** 신고가 들어올 때(사용자 화면에서 호출 예정). 기준 수 이상이면 자동 가리기 */
    receiveReport(id: number, reason: string) {
      const r = this.reports.find((x) => x.id === id); if (!r) return
      r.reasons[reason] = (r.reasons[reason] ?? 0) + 1
      if (this.rules.autoBlindReports && total(r) >= this.rules.autoBlindReports && !r.blinded) {
        r.blinded = true; useFeatured().log(`신고 ${total(r)}건으로 「${r.excerpt.slice(0, 20)}」 자동 가리기`, '자동')
      }
      this.save()
    },
    blind(id: number, on = true) { const before = this.snapshot();
      const r = this.reports.find((x) => x.id === id)!; this.need('blind', r.board)
      r.blinded = on; this.audit(`${on ? '가림' : '가리기 해제'} — 「${r.excerpt.slice(0, 24)}」`, before); this.save()
    },
    removeTarget(id: number, reasonKey: string) { const before = this.snapshot();
      const r = this.reports.find((x) => x.id === id)!; this.need('delete', r.board)
      const reason = REMOVAL_REASONS.find((x) => x.key === reasonKey)!
      r.status = 'done'; r.blinded = true; r.result = `삭제 — ${reason.label}`; r.handledBy = useFeatured().me
      this.audit(`${r.target === 'post' ? '글' : '댓글'} 삭제(${reason.label}) — ${r.author} 「${r.excerpt.slice(0, 24)}」 · 작성자·신고자에게 안내 발송`, before)
      this.save()
      return reason.notice
    },
    dismiss(id: number, note = '운영 원칙 위반 아님') { const before = this.snapshot();
      const r = this.reports.find((x) => x.id === id)!; this.need('report', r.board)
      r.status = 'dismissed'; r.blinded = false; r.result = `기각 — ${note}`; r.handledBy = useFeatured().me
      this.audit(`신고 기각 — 「${r.excerpt.slice(0, 24)}」 · 신고자에게 결과 안내`, before); this.save()
    },
    /** 법무·고객센터로 넘기기: 운영진 처리 목록에서 빠지고, 글은 가린 채로 둔다 */
    escalate(id: number) { const before = this.snapshot();
      const r = this.reports.find((x) => x.id === id)!; this.need('report', r.board)
      r.status = 'escalated'; r.blinded = true; r.result = '회사 검토로 넘김'; r.handledBy = useFeatured().me
      this.audit(`회사 검토로 넘김 — 「${r.excerpt.slice(0, 24)}」`, before); this.save()
    },
    /** 스팸 처리: 삭제와 작성자 정지를 한 번에(다음 카페 「스팸처리」 방식) */
    spam(id: number, days = 7) {
      const r = this.reports.find((x) => x.id === id)!
      this.need('delete', r.board); this.need('sanction', r.board)
      const before = this.snapshot()
      const notice = this.removeTarget(id, 'ad')
      this.sanction({ member: r.author, kind: 'mute', days, reason: '광고·도배', board: r.board, scope: this.role === 'board' ? this.myBoard : 'site', purgeDays: 7 })
      if (this.undo) this.undo.snap = before // 삭제+정지를 한 번에 되돌림
      return notice
    },
    sanction(input: { member: string; kind: SanctionKind; days?: number; reason: string; board?: string; scope?: string; note?: string; message?: string; purgeDays?: number }) {
      const before = this.snapshot()
      if (OPERATORS[input.member]) throw new Error(`${input.member}님은 운영진이에요. 운영진은 서로 제재할 수 없어요(권한 해제 후 가능)`)
      const scope = input.scope ?? 'site'
      // 게시판 운영자는 자기 게시판 한정 제재만 가능
      if (this.role === 'board' && scope !== this.myBoard) throw new Error('게시판 운영자는 자기 게시판에서만 제한할 수 있어요')
      this.need(input.kind === 'ban' ? 'ban' : 'sanction', input.board)
      if (input.kind === 'mute' && !SANCTION_DAYS.includes(input.days ?? 0)) throw new Error('정지 기간을 골라 주세요')
      const at = new Date().toISOString()
      const until = input.kind === 'mute' ? new Date(Date.now() + (input.days ?? 0) * 86_400_000).toISOString() : undefined
      const me = useFeatured().me
      this.sanctions.unshift({ id: this.nextId++, member: input.member, kind: input.kind, days: input.days, reason: input.reason, at, until, by: me, scope, note: input.note, message: input.message })
      const label = (input.kind === 'warn' ? '경고' : input.kind === 'mute' ? `${input.days}일 정지` : '영구 정지') + (scope === 'site' ? '' : ` (${boardName(scope)} 게시판만)`)
      this.audit(`${input.member} ${label} (${input.reason})${input.purgeDays ? ` · 최근 ${input.purgeDays}일 글·댓글 함께 가림` : ''}`, before)
      if (input.purgeDays) for (const r of this.reports) if (r.author === input.member && r.status === 'open') { r.blinded = true }
      // 경고 누적 → 자동 7일 정지
      if (input.kind === 'warn' && this.rules.warnsToMute && this.warnCount(input.member) >= this.rules.warnsToMute && !this.activeSanction(input.member)) {
        this.sanctions.unshift({ id: this.nextId++, member: input.member, kind: 'mute', days: 7, reason: `경고 ${this.rules.warnsToMute}회 누적`, at, until: new Date(Date.now() + 7 * 86_400_000).toISOString(), by: '자동' })
        useFeatured().log(`${input.member} 경고 ${this.rules.warnsToMute}회 누적으로 7일 정지`, '자동')
      }
      this.save()
      return label
    },
    lift(id: number, why = '운영자 해제') { const before = this.snapshot();
      const s = this.sanctions.find((x) => x.id === id)!; this.need(s.kind === 'ban' ? 'ban' : 'sanction')
      s.lifted = true; this.audit(`${s.member} 제재 해제 (${why})`, before); this.save()
    },
    answerAppeal(id: number, accept: boolean, answer: string) { const before = this.snapshot();
      this.need('appeal')
      const a = this.appeals.find((x) => x.id === id)!
      if (!answer.trim()) throw new Error('회원에게 보낼 답변을 적어 주세요')
      a.status = accept ? 'accepted' : 'rejected'; a.answer = answer
      if (accept) { const s = this.sanctions.find((x) => x.id === a.sanctionId); if (s && !s.lifted) { s.lifted = true } }
      this.audit(`${a.member} 이의제기 ${accept ? '받아들임(제재 해제)' : '유지'}`, before); this.save()
    },
    addWord(word: string, action: WordAction) { const before = this.snapshot();
      this.need('words'); const w = word.trim()
      if (!w) throw new Error('단어를 적어 주세요')
      if (this.words.some((x) => x.word === w)) throw new Error('이미 등록된 단어예요')
      this.words.unshift({ word: w, action }); this.audit(`금칙어 추가 「${w}」 → ${WORD_ACTION_LABEL[action]}`, before); this.save()
    },
    removeWord(word: string) { const before = this.snapshot(); this.need('words'); this.words = this.words.filter((x) => x.word !== word); this.audit(`금칙어 삭제 「${word}」`, before); this.save() },
    /** 글을 올리기 전 검사: 가장 센 처리 하나와, 가린 글을 돌려준다 */
    checkText(text: string): { action: WordAction | 'ok'; hits: string[]; masked: string } {
      const order: WordAction[] = ['block', 'review', 'mask']
      const hits = this.words.filter((w) => text.includes(w.word))
      const top = order.find((a) => hits.some((w) => w.action === a)) ?? 'ok'
      let masked = text
      for (const w of hits) masked = masked.split(w.word).join('*'.repeat(w.word.length))
      return { action: top, hits: hits.map((w) => w.word), masked }
    },
    setRules(r: Partial<Rules>) { this.need('settings'); Object.assign(this.rules, r); this.audit(`자동 기준 변경 (${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')})`); this.save() },
    reset() {
      Object.assign(this, { reports: clone(SAMPLE_REPORTS), members: clone(SAMPLE_MEMBERS), sanctions: clone(SAMPLE_SANCTIONS), appeals: clone(SAMPLE_APPEALS), words: clone(SAMPLE_WORDS), rules: clone(SAMPLE_RULES), nextId: 100, role: 'super', undo: null })
      this.save()
    },
  },
})

/** 회사 검토 사유는 24시간 안에 처리(웨이보 24시간·티에바 72시간 처리 기한 참고). 남은 시간(시간 단위) */
export function legalHoursLeft(r: Report) { return Math.ceil((new Date(r.firstAt).getTime() + 24 * 3600_000 - Date.now()) / 3600_000) }
export function total(r: Report) { return Object.values(r.reasons).reduce((a, b) => a + b, 0) }
export function boardName(k: string) { return BOARDS[k] ?? k }
