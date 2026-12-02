# 보배드림 시안 UI·아이콘·작업 매뉴얼

구글 시트와 같은 내용입니다. 시트: https://docs.google.com/spreadsheets/d/10cDpyO_zIlwT4esJaiQUAgwRVAcSDXJPayhsKY3iBo0/edit

값은 2026-12-01 배포본(main f3ec6bb) 코드에서 읽은 것입니다. 숫자는 384 CSS px 기준입니다.

## 1. 화면 UI 수치

| 화면 | 요소 | 값(384 CSS 기준) | 근거·원본 실측 | 코드 위치 | 확인 방법 | 상태 |
|---|---|---|---|---|---|---|
| 모바일 푸터 6칸 | 막대 높이 | 52 + 아래 안전 영역 | 초톳 앱 푸터 실측 약 55(POCO F7 Pro, ÷2.8125) | src/prototype/listing/bbm-bottom-gnb6.css | .bbm-bottom-gnb.is-six 높이 측정 | 배포 v=f3ec6bb |
| 모바일 푸터 6칸 | 위 구분선 | 1px #EBEBEB | 초톳 푸터 위 선 | 같은 파일 | computed style(실제 적용 값) border-top | 배포 |
| 모바일 푸터 6칸 | 안쪽 줄 높이 | 51 | 막대 52 − 선 1 | 같은 파일 | .bbm-bottom-gnb__inner 높이 | 배포 |
| 모바일 푸터 6칸 | 칸 수·폭 | 6칸 같은 폭(384에서 64) | 초톳 6칸, 피치 약 65 | 같은 파일 flex: 1 1 0 | 칸 폭 측정 | 배포 |
| 모바일 푸터 6칸 | 칸 안쪽 여백 | 위 9 · 아이콘과 라벨 사이 2 | 초톳 캡처 실측 | 같은 파일 | padding-top · gap | 배포 |
| 모바일 푸터 6칸 | 아이콘 크기·색 | 20×20 · 비선택 #8C8C8C · 선택 #222 | 초톳 아이콘 약 16~17(우리는 20 유지) | 같은 파일 .bbm-bottom-gnb6__icon | 크기·색 측정 | 배포 |
| 모바일 푸터 6칸 | 라벨 | 11/14 · 400 · #707070(대비 4.95:1) / 선택 700 #222 | 초톳 라벨 줄 약 12.8, 부의장 조합 | 같은 파일 .bbm-bottom-gnb__label | 글자 크기·색·대비 | 배포 |
| 모바일 푸터 6칸 | 판매 원 | 22×22 · #306BD9 · 흰 더하기 13 · 위로 튀어나오지 않음 | 초톳 등록 원 약 21~23 | 같은 파일 .bbm-bottom-gnb6__sell | 원 크기·색 | 배포 |
| 모바일 푸터 6칸 | 눌렀을 때 | 투명도 0.6 | 초톳 눌림 표시 | 같은 파일 :active | 눌러 보기 | 배포 |
| 모바일 푸터 6칸 | 바닥글 아래 여백 | 52 + 안전 영역 | 푸터가 바닥글을 가리지 않게 | 같은 파일 마지막 줄 | 맨 아래까지 스크롤 | 배포 |
| 모바일 푸터 6칸 | 메뉴 순서·동작 | 홈 · 숏폼카 · 차량검색(목록에서 선택) · 판매 · 커뮤니티 · 마이. 커뮤니티만 이동, 나머지는 안내 | 노아성 팀장 의견 · 사용자 지시 2026-12-01 | src/prototype/listing/bbm-list.tsx bbmFooterSixItems | 각 칸 눌러 보기 | 배포 |
| 모바일 푸터 6칸 | 비교 주소 | &footer=old = 이전 5칸 | 사용자 지시 | bbm-list.tsx bbmFooterSix | 주소 끝에 붙여 열기 | 배포 |
| 모바일 화면 전체 | 화면 높이 | min-height 100dvh(주소창이 보여도 지금 보이는 높이) | 100vh는 주소창만큼(약 56) 아래가 밀려 푸터가 안 보였음 | src/prototype/base.css 7행 | 실제 폰 크롬에서 주소창 보인 채 푸터 확인 | 배포 PR #1243 |
| 초톳 앱 푸터(참고 원본) | 실측값 | 높이 약 55 · 6칸 · 누르는 폭 약 57 · 피치 약 65 · 아이콘 16~17 · 등록 원 약 21 · 프사 약 20.5 · 라벨 줄 약 12.8 | POCO F7 Pro 1080×2400 캡처 ÷2.8125 | — | 코덱스 마스터 재확인 요청 | 미확인(1명 측정) |
| 커뮤니티 전체 게시판 창 | 창 모양(모바일) | 화면 전체 흰 창 · 모서리 0 · 어두운 바탕 없음 | 텐센트 비디오 9.04.90 全部频道(POCO F7 Pro adb 무손실 캡처) | public/community/board-order-panel.css | 384 캡처 | 배포 전 |
| 커뮤니티 전체 게시판 창 | 제목 | 21/28 · 500 · #111 · 잉크 위 16(실제 폰 기준, 12-01 1.07 올림) | 원본 잉크 16.0~34.5 | 같은 파일 --bp-title-size | scripts/community-board-panel/ink.py | 배포 전 |
| 커뮤니티 전체 게시판 창 | 닫기 X | 15px · 잉크 가운데 x 352 · y 24 | 원본 잉크 12.1 | 같은 파일 .boardOrderClose | ink.py | 배포 전 |
| 커뮤니티 전체 게시판 창 | 「내 게시판」·구역 제목 | 17.5/24 · 600 · #111 · 실제 폰 기준 1.07 올림(12-01) | 원본 잉크 높이 15.3 | --bp-label-size | ink.py | 배포 전 |
| 커뮤니티 전체 게시판 창 | 기본값 복원·편집 | 13/18 · 400 · 아이콘 14 · 편집 중 「완료」만 | 원본 잉크 13.9 | --bp-action-size | ink.py | 배포 전 |
| 커뮤니티 전체 게시판 창 | 칩 | 4칸 · 82×40 · 사이 8 · #F1F1F1 · 완전 둥금 · 글자 15/20 400 #111 · 첫 칩 위 100 | 원본 82.1×40.2 · 줄 간격 48 | --bp-chip-* | panel-shot.cjs | 배포 전 |
| 커뮤니티 전체 게시판 창 | 빼기·추가 원 | 16 · #9A9A9A · 칩 위 −4 · 오른쪽 +4 · 편집 중에만 | 원본 45px(16dp) | --bp-badge | panel-check.cjs | 배포 전 |
| 커뮤니티 전체 게시판 창 | 구분선 | 마지막 칩 아래 24 · 0.5px #E7E7E7 | 원본 23.8 | --bp-divider | 캡처 | 배포 전 |
| 커뮤니티 전체 게시판 창 | 열기·닫기 | 위에서 23.5 · 230ms / 260ms | 원본 120fps 녹화 | nuxt-community/app/composables/list/boardPanelMotion.ts | panel-check.cjs | 배포 전 |
| 커뮤니티 전체 게시판 창 | 추가·빼기·끌기 | 추가·빼기 움직임 없음 · 끄는 칩 1배 · 비켜나기 300ms · 길게 누르기 393ms(원본 5회 중앙값) | 원본 120fps 녹화 | 같은 파일 | panel-check.cjs | 배포 전 |

## 2. 아이콘

| 메뉴 | 파일(비선택 / 선택) | 출처 | 크기 | 색 처리 | 규칙 |
|---|---|---|---|---|---|
| 홈 | home-outline.svg / home-fill.svg | 레딧 공식 reddit/devvit-docs docs/assets/icons | 20 | CSS mask + currentColor | 원본 파일 수정 금지, icon- 접두어만 뺌 |
| 숏폼카 | video-post-outline.svg / video-post-fill.svg | 같음 | 20 | 같음 | 같음 |
| 커뮤니티 | users-outline.svg / users-fill.svg | 같음 | 20 | 같음 | 같음 |
| 차량검색 | search-outline.svg / search-fill.svg | 같음 | 20 | 같음 | 같음 |
| 판매 | add-outline.svg(선택 판 없음) | 같음 | 13(22 파랑 원 안) | mask + 흰색 | 원 색 #306BD9 |
| 마이 | profile-outline.svg / profile-fill.svg | 같음 | 20 | mask + currentColor | 로그인 뒤 원형 프사 20은 다음 단계 |
| (예비) | user-outline.svg / user-fill.svg | 같음 | — | — | profile로 바꾸기 전 것, 지금 안 씀 |
| 폴더 | public/assets/bbm/footer6/ + CREDITS.md |  |  |  | 새 아이콘은 출처를 CREDITS.md에 적는다 |
| 커뮤니티 · 전체 게시판 창 빼기 / 추가 | icon-subtract-fill.svg / icon-add-fill.svg | 레딧 공식 reddit/devvit-docs 48655e3 | 10(회색 원 16 안) | img + filter로 흰색 | 원은 CSS #9A9A9A, 값은 --bp-badge-glyph |
| 커뮤니티 · 전체 게시판 창 「완료」 체크 | icon-checkmark-fill.svg | 레딧 공식 reddit/devvit-docs 48655e3 | 14(아래로 0.26) | img + filter로 검정 | 이전 sort-check.svg(선 그림, 레딧 원본 아님) 대체. 정렬 메뉴 등 다른 곳의 sort-check는 그대로 |
| 커뮤니티 · 전체 게시판 창 기본값 복원 / 편집 | icon-refresh-outline.svg / icon-edit-outline.svg | 레딧 공식 reddit/devvit-docs | 13 / 13.5 | img + filter로 검정 | 값은 --bp-ico-restore · --bp-ico-edit · --bp-ico-done (board-order-panel.css) |
| 커뮤니티 · 글만 보기 사진 / 영상 표시 | icon-image-post-outline.svg / icon-video-post-outline.svg | 같음 | 14 | 투명도 .58 | 치지직 media-image · media-video 대체 |
| 커뮤니티 · 베스트 랭킹 안내 | icon-info-outline.svg | 같음 | 기존 크기 | — | 초톳 info 대체 |
| 커뮤니티 · 연비·전비 위치 / 저장 | icon-location-outline.svg / icon-save-outline.svg | 같음 | 18 / 기존 크기 | — | 초톳 location · bookmark 대체 |
| 커뮤니티 · 결함·불만 · 리뷰 저장 / 사진 / 필터 | icon-save-outline.svg / icon-camera-outline.svg / icon-filter-outline.svg | 같음 | 기존 크기(필터 14) | — | 치지직 bookmark · camera · filter 대체 |
| 커뮤니티 · 그대로 둔 것 | 댓글·추천·비추천(네이버), 평점 별(초톳), 마이·찜·PC 머리줄(assets/icons/bb) | — | — | — | 사용자 지시·사이트 공용이라 유지 |
| 커뮤니티 폴더 | public/community/assets/reddit-ui/icon-*.svg |  |  |  | 레딧 원본 파일 이름 그대로(icon- 접두어 유지) |

## 3. 작업 매뉴얼

| 순서 | 할 일 | 방법·도구 | 통과 기준 | 금지 |
|---|---|---|---|---|
| 1 | 원본 실측 | 실제 폰 또는 캡처. 1080 폭은 ÷2.8125로 384 CSS 환산 | 값마다 근거(캡처·기기) 기록 | 기억·추측으로 숫자 쓰기 |
| 2 | 규칙 먼저 적기 | docs/quick-filter-spec.md에 날짜·사용자 지시와 함께 | 코드보다 규칙이 먼저 | AGENTS.md에 퀵필터 규칙 넣기 |
| 3 | 코드 고치기 | src/prototype/ 아래만. 새 화면은 Nuxt 4 · Vue 3 스택 | 보호 파일 미변경 | 리액트로 새 화면 만들기 |
| 4 | 아이콘 | 노션 원본·공식 원본 그대로, mask로 색·크기만 | CREDITS.md 출처 기록 | 원본 패스 다시 그리기·두께 바꾸기 |
| 5 | 검증 | npm run verify:qf (배포 때는 npm run verify) | 통과 | 실패한 채 넘기기 |
| 6 | PR | 이름 있는 브랜치 → PR → reports/pr-번호.md | 보고서 8항목 | main에 바로 커밋 |
| 7 | 병합·배포 | 사용자 승인 뒤에만 | &debug=1 배지가 새 커밋 | 승인 없는 병합·배포 |
| 8 | 실제 폰 확인 | 화면 아래 고정 요소는 배포 뒤 실제 폰 크롬에서 확인 | 주소창 보인 채 푸터 보임 | 에뮬레이션만 믿기 |
| 9 | 기록 | 구글 시트(이 문서) · 깃허브 docs/ui-manual.md · 노션 · 에이전트 채널 전달문 | 세 곳 내용 같음 | 원드라이브 사용, 한글 파일명 다운로드 파일 |
| 10 | 폰 사용 규칙 | 한 번에 한 에이전트, 노션에 시작·끝 줄 | 화면 먼저 확인 | 찜·채팅·전화·글쓰기·로그인·결제, 잠금 해제, 설정 변경 |

## 4. 변경 이력

| 날짜 | PR·커밋 | 내용 | 배포 v | 확인 |
|---|---|---|---|---|
| 2026-12-01 | #1241 df368f5 | 푸터 6칸 시안(&footer=six) | — | 에뮬레이션 |
| 2026-12-01 | #1242 311146f | 푸터 6칸을 기본으로(이전은 &footer=old) | — | 에뮬레이션 |
| 2026-12-01 | #1243 b30a0e2 | 실제 폰에서 푸터 안 보이던 문제(100vh → 100dvh) | f3ec6bb에 포함 | POCO 크롬 |
| 2026-12-01 | f3ec6bb | 부의장 조합(라벨 #707070 · 판매 원 22 · 마이 profile) | f3ec6bb · 번들 assets/main-DPCCGvVP.js | POCO 크롬 08:06 KST 배지 |
| 2026-12-01 | #1253 | 커뮤니티 전체 게시판 창: 실제 폰(POCO 크롬) 재측정으로 제목·「내 게시판」 글자 1.07 올림, 길게 누르기 400 → 393ms, 사진·파비콘 404 수정 | 배포 전 | 에뮬레이션 360·384·393·412(실제 폰 재측정은 배포 뒤) |
| 2026-12-01 | #1255 2b9d9c3 | 커뮤니티 아이콘 레딧 통일 보강(창 빼기·추가, 사진·영상 표시, 안내, 위치, 저장, 사진, 필터 11곳) | 2b9d9c3 · 번들 assets/main-B6sRaS15.js · 커뮤니티 _nuxt/Djr8qrfT.js | 배포본 384 에뮬레이션(배지 main @ 2b9d9c3 · 15:56 KST, 깨진 그림 0 · 넘침 0 · 오류 0). 실제 폰 확인 전 |
| 2026-12-01 | #1256 efa3210 | 전체 게시판 창 편집 중 「완료」 체크를 레딧 원본 checkmark-fill로 교체 · 아이콘 균형(기본값 복원 14 → 13, 편집 14 → 13.5, 완료 14) | 병합 전 | 로컬 384 측정(보이는 높이 12.9 · 12.1 · 8.9, 글자 가운데와 차 0.06 이하 · 넘침 0 · 오류 0) |
| 2026-12-01 | #1256 (추가) | 커뮤니티 넉스트 20개 화면의 레딧 아닌 아이콘 전부 레딧 원본으로(닫기·뒤로·검색·메뉴·찜·공유·체크·마이 메뉴 16줄·PC 글쓰기 도구) + 보이는 크기 보정 | 병합 전 |

## 5. 평가 요청 · 미확인

| 번호 | 항목 | 상태 | 담당 제안 | 메모 |
|---|---|---|---|---|
| 1 | 넉스트 판(/bobaedream/nuxt/?qf=guazi)이 아직 5칸 푸터 | 원인 미확인 | 의장 | 리액트 판만 6칸 확인 |
| 2 | 초톳 푸터 실측값 재확인 | 1명 측정 | 코덱스 마스터 | POCO로 같은 방법 재측정 |
| 3 | 매물 상세에서 푸터 숨김 여부(초톳) | 미확인 | 코덱스 노트북 1 | S25로 확인 |
| 4 | &debug=1 배지가 푸터와 겹침 | 알고 있음 | 부의장 의견 | 배지 위치 올릴지 |
| 5 | 아이콘 20 vs 초톳 16~17 | 유지 중 | 부의장 의견 | 줄일지 판단 |
| 6 | 이 매뉴얼의 열 구성·빠진 항목 | 평가 요청 | 전체 | 틀린 숫자·빠진 화면 지적 |

## 고치는 법

- 화면 값을 바꾸면 같은 PR에서 이 문서와 구글 시트의 해당 줄을 함께 고친다.
- 새 화면을 작업하면 「1. 화면 UI 수치」에 줄을 더하고, 아이콘을 더하면 「2. 아이콘」에 더한다.
