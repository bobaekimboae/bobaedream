# 멀티 차량 카테고리 API (최소 기능 v0.1, 2026-12-04)

- 서버: `category-api/` (Laravel 12 · PHP 8.4 · PostgreSQL 운영 / SQLite 시험). 관리자 화면: `nuxt-admin` 「멀티 카테고리」 메뉴(Nuxt 4.5 · Vuetify 3.10 · Pinia).
- 기준: 부의장 최종 설계 v1(노드 종류 primary · query · theme · shortcut · collection), 허브 결정(상태 준비 → 시범 → 공개 → 닫기, 올드카 만 25년, 테마관 1뎁스, 전기차 독립, ATV 바이크 하위), 사용자 결정(지게차 = 소속 자재운반장비 + 건설기계 바로가기).
- 원칙: 관리자는 **편집본**을 고치고, **배포**해야 사용자 화면이 바뀐다. 사용자 API 는 배포본만 읽는다. 되돌리기는 「지금 배포본」 가리킴만 바꾼다(편집본은 그대로).

## 데이터 모양

| 표 | 하는 일 |
|---|---|
| `categories` | 노드. `kind`, `vehicle_type`(매물 원장, 비우면 부모 값), `status`, `allow_listing`, `show_main`, `inherit_fields`, `rule`(query · theme), `target_id`(shortcut) |
| `field_definitions` | 필드 사전(모든 유형 공통 칸). `type` select · multiselect · range · number · text · boolean, `parent_key`(앞 칸에 따라 선택지가 바뀜), `options[{value,label,parent?}]` |
| `category_fields` | 배치: 노드 × 필드 × 쓰임새(filter · register · list · detail), `required` · `chip`(상단 칩) · `quick_rail`(퀵필터 줄) · `hidden`(물려받은 칸 끄기) |
| `category_releases` · `category_release_pointer` | 배포본(그 순간 전체를 JSON 한 덩어리) · 지금 나가는 배포본 |
| `category_audit_logs` | 누가 무엇을 바꿨는지 |

필드 상속: 최상위 → 자신 순서로 배치를 쌓고, 같은 (필드, 쓰임새)는 자식 값으로 바꾸며 `hidden` 이면 뺀다. `inherit_fields=false` 노드에서 새로 시작(예: 버스). 조건 노드에 배치가 없으면 같은 차량 유형의 최상위 소속 노드 배치를 쓴다(예: 올드카 → 중고차).

조건(`rule`): `{"all"|"any":[{"field","op","value"}], "include":[코드], "exclude":[코드]}`. 연산자 `= != < <= > >= in not_in between`. 값 `now-25` = 올해(한국 시간) − 25. 응답의 `listingFilter` 는 Meilisearch filter 문자열(검색 엔진 결정 전, 공식 문서 기준).

## 사용자 API (배포본, 로그인 없음)

| 경로 | 응답 `data` |
|---|---|
| `GET /api/categories?pilot=1` | `{ release, tree:[{code,name,kind,vehicle_type,status,main,listing,target?,children}] }` — 기본 공개만, `pilot=1` 이면 시범 포함 |
| `GET /api/categories/{code}/schema?pilot=1` | `{ code,name,kind,vehicle_type,status,listing, shortcut:{from,to}?, drillPath[], chips[], quickRail, fields:{filter,register,list,detail}, listingFilter, release }` |

## 관리자 API (`Authorization: Bearer <CATEGORY_ADMIN_TOKEN>`)

토큰은 서버 환경변수로만 둔다(코드 · 파일 · 커밋 · 노션에 값을 쓰지 않음). 비어 있으면 관리자 API 전체가 닫힌다(503 `admin_closed`). 회원 로그인(Sanctum · admin_role) 연동 때 `AdminToken` 미들웨어만 바꾼다. `X-Admin-Name`(퍼센트 인코딩 허용) = 기록에 남길 작업자 이름.

| 방법 · 경로 | 하는 일 · 주요 오류 코드 |
|---|---|
| `GET /api/admin/categories` | 편집본 노드 전체(+ `field_count`) |
| `POST /api/admin/categories` | 만들기 · `invalid`(code 형식/겹침) |
| `PATCH /api/admin/categories/{id}` | 고치기 · `cycle`(자기 아래로 옮김) |
| `DELETE /api/admin/categories/{id}` | 지우기 · `has_children` `has_shortcut` `is_open`(공개 중이면 먼저 닫기) |
| `PUT /api/admin/categories/reorder` `{parent_id, ids[]}` | 같은 부모 안 순서 · `reorder_mismatch` |
| `GET/PUT /api/admin/categories/{id}/fields` `{items:[{field_key,usage,required,chip,quick_rail,hidden}]}` | 배치 통째로 바꾸기 · `duplicate_field` `shortcut_fields` |
| `GET /api/admin/preview/{code}/schema` | 편집본 기준 스키마(모든 상태) |
| `GET/POST/PATCH/DELETE /api/admin/fields` | 필드 사전 · `options_required` `options_duplicate` `field_in_use` `field_is_parent`, `key` 는 만든 뒤 못 바꿈 · 기본 칸 이름 금지 |
| `GET /api/admin/validate` | 배포 전 검사 `{errors, warnings, issues[{level,node,code,message}]}` |
| `GET /api/admin/diff` | 편집본이 배포본과 다른지 |
| `GET /api/admin/releases` · `POST /api/admin/releases {note}` | 배포 기록 · 배포(`release_invalid` + `issues`, `release_unchanged`) |
| `POST /api/admin/releases/{id}/activate` | 되돌리기/다시 앞으로 · `release_current` |
| `GET /api/admin/audit?limit=` | 작업 기록 |

오류 모양(community-api 와 같음): `{ ok:false, error:"한국어 한 줄", code:"영문 고정값", fields?:[칸], issues?:[검사 결과] }`.

검사 규칙(오류): 주소 이름 겹침/형식, 부모 없음 · 순환, 바로가기 대상 없음/바로가기를 가리킴/필드 배치, 바로가기 아래 노드, 조건 없음 · 모르는 칸 · 연산자 · 없는 포함/제외 코드, 최상위 소속 노드에 차량 유형 없음, 앞 칸(`parent_key`) 없이 뒤 칸만 배치, 등록 허용인데 등록 칸 없음. 확인(경고): 부모가 공개 전, 조건에 차량 유형 없음, 묶음 노드 등록 허용, 부모와 차량 유형 다름.

## 시험

- `bash category-api/tests/smoke.sh` — 서버 62개(사용자 응답 · 인증 · 편집 · 검사 · 배포 · 되돌리기 · CORS)
- `cd nuxt-admin && npx vitest run` — 화면 엔진이 PHP 엔진과 같은 답(37개 노드 전부) + 브라우저 목업 흐름
- PHP ↔ TS 비교 파일 다시 만들기: `php category-api/tests/make-fixture.php`(시드한 DB 환경변수로)

## 아직 아님(다음 단계)

회원 로그인 · 권한(staff/매니저) 연동, 매물 원장 · 검색 색인(Meilisearch/ES) 연결과 대수 집계, 노드별 아이콘 · 이미지, 엔카 92개 세부형식 · 적재용량 전량 입력, 배포 예약, 편집본 → 이전 배포본으로 되살리기, PostgreSQL 실서버 마이그레이션 시험.
