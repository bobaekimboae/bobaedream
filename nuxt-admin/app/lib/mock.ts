// 화면 확인용 예시 글(가상). 글쓴이·숫자는 실제 회원·글이 아니다.
import type { Board, Entry, Post } from './featured'
import { HOUR } from './featured'

export const BOARDS: Board[] = [
  { code: 'free', name: '자유게시판', desc: '자동차와 일상 이야기' },
  { code: 'blackbox', name: '블박 게시판', desc: '블랙박스 영상 제보·과실 상담' },
  { code: 'domestic', name: '국산차 게시판', desc: '국산차 오너 이야기' },
  { code: 'import', name: '수입차 게시판', desc: '수입차 오너 이야기' },
  { code: 'politics', name: '정치 게시판', desc: '정치·사회 토론', mainExcluded: true },
  { code: 'after', name: '후방주의', desc: '성인 게시판', mainExcluded: true },
]

export const POSTS: Post[] = [
  { id: 101, board: 'blackbox', title: '고속도로 1차로 역주행 차량 영상 — 경찰 신고 결과 공유', author: '정의의블박', like: 812, cmt: 344, view: 98200, hoursAgo: 5 },
  { id: 102, board: 'blackbox', title: '스쿨존 신호 위반 차량 신고했더니 온 답변', author: '아이아빠', like: 356, cmt: 141, view: 26700, hoursAgo: 9 },
  { id: 103, board: 'blackbox', title: '교차로 꼬리물기 과실 비율 질문드립니다', author: '초보운전3년', like: 214, cmt: 302, view: 19800, hoursAgo: 14 },
  { id: 104, board: 'blackbox', title: '터널 안 차선 변경 사고 — 상대 보험사 100:0 주장', author: '출퇴근러', like: 188, cmt: 96, view: 15400, hoursAgo: 20 },
  { id: 105, board: 'blackbox', title: '주차장 문콕 범인 찾은 후기', author: '블박매니아', like: 298, cmt: 97, view: 22400, hoursAgo: 30 },
  { id: 106, board: 'free', title: '20만km 탄 그랜저 HG, 엔진오일 교환 주기 정리', author: '오일장인', like: 421, cmt: 188, view: 41200, hoursAgo: 7 },
  { id: 107, board: 'free', title: '세차장 사장님이 알려준 유리 유막 제거 순서', author: '광택러', like: 265, cmt: 77, view: 18900, hoursAgo: 11 },
  { id: 108, board: 'free', title: '첫 차로 경차 vs 준중형, 1년 타보고 느낀 점', author: '사회초년생', like: 133, cmt: 210, view: 12100, hoursAgo: 26 },
  { id: 109, board: 'domestic', title: '쏘렌토 하이브리드 겨울 연비 실측(영하 10도)', author: '연비기록', like: 302, cmt: 120, view: 27600, hoursAgo: 16 },
  { id: 110, board: 'domestic', title: '아반떼 CN7 순정 휠 교체 전후 사진', author: '휠교체', like: 88, cmt: 41, view: 7300, hoursAgo: 40 },
  { id: 111, board: 'import', title: 'E클래스 W214 출고 1주일 후기', author: '삼각별', like: 512, cmt: 233, view: 52100, hoursAgo: 12, flags: ['report'] },
  { id: 112, board: 'import', title: '911 카레라 중고 구입 전 꼭 볼 곳 7가지', author: '포르쉐꿈나무', like: 377, cmt: 158, view: 33800, hoursAgo: 22 },
  { id: 113, board: 'politics', title: '유류세 인하 연장 논의, 어떻게 보세요', author: '시민A', like: 640, cmt: 512, view: 60300, hoursAgo: 8, flags: ['politics'] },
  { id: 114, board: 'after', title: '레이싱모델 촬영회 사진 모음', author: '찍사', like: 455, cmt: 90, view: 70100, hoursAgo: 10, flags: ['adult'] },
  { id: 115, board: 'free', title: '삭제 요청된 글', author: '익명', like: 50, cmt: 3, view: 900, hoursAgo: 3, flags: ['blind'] },
]

export function seedEntries(now: number): Entry[] {
  return [
    { id: 1, postId: 101, placement: 'main', boardCode: null, mode: 'featured', position: 1, displayTitle: '', notifyAuthor: true, startsAt: now - 3 * HOUR, endsAt: now + 21 * HOUR, status: 'live', createdBy: '운영팀 김보배', createdRole: 'staff', createdAt: now - 3 * HOUR },
    { id: 2, postId: 106, placement: 'main', boardCode: null, mode: 'pinned', position: 1, displayTitle: '엔진오일 교환 주기, 20만km 오너가 정리했어요', notifyAuthor: true, startsAt: now - 2 * HOUR, endsAt: now + 22 * HOUR, status: 'live', createdBy: '운영팀 김보배', createdRole: 'staff', createdAt: now - 2 * HOUR },
    { id: 3, postId: 102, placement: 'board', boardCode: 'blackbox', mode: 'pinned', position: 1, displayTitle: '', notifyAuthor: true, startsAt: now - 6 * HOUR, endsAt: now + 66 * HOUR, status: 'live', createdBy: '블박 매니저', createdRole: 'manager', createdAt: now - 6 * HOUR },
    { id: 4, postId: 104, placement: 'board', boardCode: 'blackbox', mode: 'featured', position: 1, displayTitle: '', notifyAuthor: true, startsAt: now - 1 * HOUR, endsAt: now + 71 * HOUR, status: 'live', createdBy: '블박 매니저', createdRole: 'manager', createdAt: now - 1 * HOUR },
    { id: 5, postId: 105, placement: 'main', boardCode: null, mode: 'featured', position: 0, displayTitle: '', notifyAuthor: true, startsAt: now, endsAt: now + 24 * HOUR, status: 'requested', createdBy: '블박 매니저', createdRole: 'manager', createdAt: now - 30 * 60_000 },
    { id: 6, postId: 109, placement: 'main', boardCode: null, mode: 'featured', position: 2, displayTitle: '', notifyAuthor: true, startsAt: now + 4 * HOUR, endsAt: now + 28 * HOUR, status: 'scheduled', createdBy: '운영팀 김보배', createdRole: 'staff', createdAt: now - HOUR },
  ]
}
