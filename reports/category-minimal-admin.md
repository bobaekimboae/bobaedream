# 멀티 카테고리 관리자 · API 최소 기능 (2026-12-04)

## ① 한 줄 요약
카테고리 트리·필드 사전·필드 배치를 관리자 화면에서 고치고 「배포」를 눌러야 사용자 화면이 바뀌는 최소 기능(Laravel 12 API + 넉스트 관리자 화면 3장)을 만들어, 실제 서버에 붙여 끝까지 시험했다.

## ② 과제 · 브랜치 · 커밋 · 상태
- 과제 ID: 없음(사용자 지시 「오늘 관리자 기능 api 생성 등 최소 기능 제작 구현으로 테스트 해보자」)
- 브랜치: `category/minimal-admin` · 커밋: 이 보고서가 들어간 커밋 · PR: 없음
- 상태: 푸시만. 병합·배포 안 함(지시 없음)

## ③ 한 일
1. `category-api/`(Laravel 12): 편집본 표 3개(노드·필드 사전·배치) → 검사 → 배포본 1장으로 굳히는 구조. 되돌리기는 「지금 배포본」 가리킴만 바꾼다.
2. 사용자 API 2개(트리, 카테고리 스키마 = 칩·퀵필터·필드·Meilisearch 검색 조건), 관리자 API 18개(만들기·고치기·지우기·순서·배치·미리보기·검사·배포·되돌리기·작업 기록).
3. 초기값 37개 노드·25개 필드: 부의장 설계 v1 + 허브 결정 + 「지게차는 자재운반장비 소속 + 건설기계 바로가기」.
4. 관리자 화면(`nuxt-admin` 「멀티 카테고리」 메뉴): 카테고리 트리 / 필드 사전 / 배포. 서버 연결과 브라우저 목업 두 가지로 동작.
5. 화면 계산 엔진(TS)이 서버 엔진(PHP)과 똑같은 답을 내는지 37개 노드 전부 비교 시험.

## ④ 동작 점검표
| 흐름 | 결과 |
|---|---|
| 노드 고침 → 「배포 안 한 변경」 표시 | 통과 |
| 고친 뒤 사용자 API는 그대로(배포 전) | 통과 |
| 오류 있으면 배포 막힘 + 문제 노드로 이동 | 통과 |
| 배포 v2 → 사용자 API 바뀜 | 통과 |
| v1로 되돌리기 → 사용자 API 원래대로 | 통과 |
| 작업 기록에 작업자 이름 | 통과 |
| 바로가기(건설기계 › 지게차) → 자재운반장비 지게차 스키마 | 통과 |
| 모바일 390 가로 넘침 | 없음 |

![필드 사전](category-minimal-admin/m1-fields.png)
![스키마 미리보기](category-minimal-admin/m2-preview.png)
![배포 막힘](category-minimal-admin/m3-blocked.png)
![배포 후](category-minimal-admin/s1-published.png)
![되돌리기](category-minimal-admin/s2-rollback.png)
![모바일](category-minimal-admin/s3-mobile.png)

## ⑤ 검증
- 서버 시험 `bash category-api/tests/smoke.sh` 62/62
- 화면 시험 `npx vitest run`(nuxt-admin) 16/16(PHP↔TS 비교 포함), `vue-tsc` 오류 0, `nuxt generate` 성공
- 실서버 + 화면 끝까지 시험(Playwright) 17/17, 콘솔 오류 0(PC · 모바일)
- OpenAPI 문서 검사(Redocly) 통과
- 퀵필터 화면은 건드리지 않아 verify:qf · measure:qf 대상 아님

## ⑥ 원래 설계와 다르게 둔 것
- 관리자 로그인 대신 임시 토큰(서버 환경변수 `CATEGORY_ADMIN_TOKEN`). 값은 어디에도 적지 않음. 회원 로그인 연동 때 미들웨어만 바꾼다.
- 검색 대수(패싯)는 아직 없음. 스키마가 Meilisearch filter 문자열만 내준다.
- 시안 저장소라 `vendor`는 community-api 것을 링크해 씀(같은 Laravel 12). 실서버는 `composer install`.

## ⑦ 못 한 것 · 다음
- 회원 권한 연동, 매물 원장·검색 색인 연결과 대수 집계, 노드 아이콘·이미지, 엔카 세부형식·적재용량 전량, 배포 예약, PostgreSQL 실서버 시험.
- 발견: `community-api` 는 Laravel 기본 CORS 설정 때문에 모든 출처(`*`)를 허용한다. 이번 서버는 막았고, community-api 는 손대지 않았다.
- 기존 `apps/variable-category-admin`(범위 밖)은 건드리지 않았다.

## ⑧ 확인 방법
- 배포 안 함 → 링크 없음. 로컬: `docs/category-api.md` · `category-api/README.md` 순서대로 서버를 띄우고 `nuxt-admin` 을 `pnpm dev` 로 열어 「멀티 카테고리」 메뉴. 서버 없이 보려면 연결 창에서 「브라우저 목업」.
