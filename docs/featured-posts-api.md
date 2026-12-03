# 인기글 지정 백엔드 — 개발자 인계 (2026-12-03)

에이전트(클로드 마스터 1)가 사람 손 없이 만든 Laravel 12 백엔드. 명세 원본: 노션 「커뮤니티 인기글 지정 통합 명세」 42bee9c4b60681a0a438c0be40fb2bae.
위치: `community-api/` (PHP 8.4 · Laravel 12 · Sanctum · PostgreSQL 15, 로컬 시험은 SQLite).

## 1. 무엇을 하나
- 관리자(운영팀 staff · 게시판 매니저 manager)가 글을 **메인** 또는 **게시판** 인기글 자리에 **운영자 추천(featured)** 또는 **순위 고정(pinned)** 으로 올린다.
- 칸 수: 메인 추천 3 · 고정 2, 게시판 추천 6 · 고정 2. 꽉 차면 **가장 먼저 지정된 것이 자동으로 내려간다**.
- 기본 기간: 메인 24시간 · 게시판 72시간(1~720시간). 미래 시각을 주면 예약.
- 매니저는 맡은 게시판만 지정, 메인에 올리면 **검토 요청** → 운영팀 승인/반려(승인 시점부터 기간을 다시 셈).
- 신고 처리 중 · 블라인드 · 삭제된 글은 지정 불가 + 스케줄러가 1분마다 자동 해제. 성인 글은 메인 금지.
- 사용자 화면은 `pinned → featured → ranked(자동 순위)` 순서로 받는다. 자동 순위 = 추천×3 + 댓글×2 + 조회÷100, 24시간마다 절반, 추천 20 이상 · 72시간 이내, 메인은 정치 제외, 지정된 글 제외.

## 2. API (응답은 BD-APISERVER 모양 `{ data, message }`, 오류는 `{ ok:false, error, code, fields? }`)
| 방법 | 주소 | 누가 |
|---|---|---|
| GET | `/api/community/popular?placement=main\|board&board=` | 누구나 |
| GET | `/api/community/admin/featured?placement&board&mode&status` | staff · manager |
| POST | `/api/community/admin/featured` | staff · manager |
| PATCH | `/api/community/admin/featured/{id}` | staff · 자기 게시판 manager |
| DELETE | `/api/community/admin/featured/{id}` | staff · 자기 게시판 manager |
| PUT | `/api/community/admin/featured/reorder` | staff · 자기 게시판 manager |
| POST | `/api/community/admin/featured/{id}/approve` · `/reject` | staff |
| GET | `/api/community/admin/featured/logs` | staff · manager |

계약 원본: `community-api/openapi.yaml` 1.2.0. 주요 오류 code: `blocked` · `duplicate`(409) · `invalid_hours` · `board_mismatch` · `forbidden`(403) · `not_requested`(409) · `stale_order`(409).

## 3. 표
- `community_featured_entries` — 지정 한 건(자리 · 방식 · 위치 · 기간 · 상태 · 지정자 · 검토자 · 해제 이유)
- `community_featured_logs` — 모든 동작 기록(actor_id null = 스케줄러 자동 처리)
- `community_board_managers` — 매니저가 맡은 게시판
- `users.admin_role` (staff · manager), `community_posts.report_pending · adult · politics`

## 4. 코드 구조
- `app/Community/Featured/FeaturedRules.php` — 규칙 순수 함수. 관리자 화면 `nuxt-admin/app/lib/featured.ts` 와 한 줄씩 같다(한쪽을 고치면 다른 쪽도).
- `app/Community/Featured/FeaturedService.php` — DB 저장 · 칸 단위 잠금(PostgreSQL advisory lock) · 기록.
- `app/Http/Controllers/Admin/FeaturedController.php` · `PopularController.php`, 라우트 `routes/api.php`.
- 스케줄러 `community:featured-tick` 1분마다(`routes/console.php`). 운영 서버에 `php artisan schedule:work` 또는 cron 필요.

## 5. 시험
```
cd community-api && composer install
php tests/featured-rules.php      # 규칙 25개(서버 없이)
bash tests/featured-smoke.sh      # API 35개(SQLite + 내장 서버)
```

## 6. 실서비스(BD-APISERVER)로 옮길 때 — 사람이 정할 것
1. 기존 `/v1/articles/popular` 응답에 `featured` · `pinned` 배열을 더하는 방식(제안)인지, 새 주소인지.
2. `recommendation_score` 실제 계산식 — 기존 서버 값을 쓰면 `FeaturedRules::score` 를 그 값으로 바꾼다.
3. 관리자 역할 · 매니저 게시판을 기존 회원/권한 표 어디에 둘지(`users.admin_role` 은 이 모듈 임시).
4. 신고 · 블라인드 · 정치 · 성인 표시가 기존 글 표의 어느 칸인지.
5. 칸 수(메인 추천 3 vs 1), 기본 기간, 작성자 알림 문구.
