// 「전체 게시판」 창 움직임 값(한 곳). 근거: 텐센트 비디오 9.04.90 「全部频道」 2026-12-01 실측
// (POCO F7 Pro · 450dpi(2.8125) · 120Hz 화면 녹화 · reports/pr-*/board-panel-measure.md 의 행 번호).
export const boardPanelMotion = {
  // D-01 열기: 위에서 23.5dp 내려오며 나타남, 230ms (가운데 시점 진행 0.6)
  openMs: 230,
  openEase: 'cubic-bezier(.25,0,.6,1)',
  // D-02 닫기: 위로 23.5dp 올라가며 사라짐, 260ms (가운데 시점 진행 0.45)
  closeMs: 260,
  closeEase: 'cubic-bezier(.45,0,.67,1)',
  slidePx: 23.5,
  // D-05·06 추가 · 빼기: 원본은 움직임 없이 바로 바뀜(1프레임)
  addRemoveMs: 0,
  // D-08 끌 때 다른 칩이 비켜나는 시간: 약 300ms, 감속
  reflowMs: 300,
  reflowEase: 'cubic-bezier(.2,.7,.3,1)',
  // D-07 끄는 칩: 크기·그림자 변화 없음
  dragScale: 1,
  // D-04 길게 눌러 편집 시작(원본 누른 순간 미측정 → 안드로이드 기본 길게 누르기 400ms)
  longPressMs: 400,
  dragHoldMs: 180,
} as const
export const boardPanelIsSheetWidth = () => typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches
