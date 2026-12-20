---
name: "bobae-shortform-cards"
description: "보배드림 매물 숏폼(벨기에판)에 독립 카드 컷 — 차량 정보·성능점검·보험이력·제원·가격 인하 — 을 만들고 말하기 순서·컷 넘김·카드 효과음·사실 검사까지 넣을 때."
---

# 숏폼 카드 컷 (벨기에판 편집 스타일)

카드 컷 = 매물 사진 위에 흰 판을 깔고 줄(칸)을 하나씩 켜며 사실을 읽어 주는 독립 컷. 확인 기준: 2026-12-21, main 02c156910. 숫자·문장 틀은 아래 규칙 파일에만 있다. 이 문서와 다르면 파일이 맞다. 판 고르기·출고 검사 전체는 `bobae-as24-be-edit`, 사진판 전체 순서는 `bobae-photo-shorts-be`. 저장소 사본: `shortform-kit/skills/bobae-shortform-cards/SKILL.md`.

## 1. 카드 종류와 만드는 곳
| 카드 | cards.json 키 | 기법 코드 | 무엇 | 근거 자료 |
|---|---|---|---|---|
| 차량 정보 | `overview` | SG-CARD-BASIC | 아이콘 + 항목명 + 값 2열 칸(최초등록·주행·연료·변속기·배기량·색상). 사진판은 2번째 컷 | 매물 정보 |
| 성능점검 | `report` | SG-CARD-INSPECT | 머리 → 체크 줄 하나씩, 차체 그림 위 도장 | 성능·상태점검기록부 |
| 보험이력 | `insurance` | SG-CARD-INSURE | 조회 요약판 일부 + 줄마다 켜짐 + 맨 아래 「보험 처리 안 한 사고는 안 나옴」 | 카히스토리 |
| 제원 | `spec` | SG-CARD-SPEC | 큰 숫자 칸 2×N, 말하는 숫자 하나 = 칸 하나 | 카탈로그 제원 |
| 가격 인하 | `price` | — | 옛 가격 X줄 → 새 가격 | 딜러 글 |
| 딜러 엔딩 | (cfg `END_CARD`·`DEALER_LOGO`) | SG-END-DEALER | 끝 2초 로고/딜러 명함 | 판 잠금 `end_logo|end_dealer_card` |

- 카드 이미지: `python3 scripts/shortform/photo_listing/report_cut.py <차 폴더>` → `src2/pNN.png`(머리 1장 + 줄 수만큼, 번호는 각 카드 `first`부터). 결과 JSON의 `bottom`(카드 아랫선)으로 자막 높이를 맞춘다.
- 겉모양: cards.json `style`(`tape` 테이프 띠 · `white` 흰 머리만) · `chip_titles`.
- 성능지 읽기: HTML 기록부는 `inspect_parse.py <기록부.html>`(체크된 값만, 차량번호·차대번호 제외), 사진 기록부는 `report_cut.py <차 폴더> --read`(대조용 — 칸에는 사람이 확인한 사실만).

## 2. 말하기 순서 (성능점검 카드, `card_routine_rules.json`)
1. 첫 카드 컷: 「성능점검기록부 요약합니다.」 그대로. 다른 말로 바꾸지 않는다.
2. 문제없는 줄을 카드 줄 순서대로 한 문장씩: 「○○ 없습니다!」, 둘째부터 「○○ 이력도 없습니다!」.
3. 확인 필요(warn) 줄은 맨 뒤에 모아 「다만 ○○ 표시가 있습니다.」 한 문장. 괜찮다·문제없다 같은 판단을 붙이지 않는다.
4. 카드 다음 컷은 딜러 상담 연결 문장.
- 대본 초안: `python3 card_routine.py <차 폴더>`, 받아쓰기 뒤 CUTS 뼈대: `--cuts <카드 첫 어절 번호>`.
- 다른 카드(차량 정보·제원·보험)도 「말하는 항목 하나 = 칸 하나 = 문장 하나」로 쓴다. 이 카드들의 문장 틀은 아직 규칙 파일에 없다.

## 3. cfg에 넣는 것
- `CARD_PHOTOS`: 카드 컷 사진 번호(딜러 줄이 깜빡이지 않게, 카드 효과음도 이 번호만).
- `SECTIONS`: 카드 구간 제목 칩(성능점검은 `section_title` 「성능점검」).
- `CAP_CY_PHOTOS`: 자막을 카드 아래로(규칙 `layout.caption_cy_px` 1660, 구간 칩 282).
- 켄번스 정지 `(.5,.5,1.0,1.0,.5)`, 첫 카드 넘김 `flash`(가격은 `dip_black`), 줄 공개는 `reveal`, 카드 뒤 사진 컷은 `whip_l`/`fade_long`.
- 카드 컷에는 노랑 칩을 띄우지 않는다. 카드에 이미 나온 숫자 컷은 `NUM_SKIP_PHOTOS`로 큰 숫자를 빼서 겹치지 않게.

## 4. 카드 효과음 (`option_visual_rules.json` → `layout.card_sfx`)
- 차량 정보 카드 묶음에만: 머리 = 시동, 줄은 컷 자막 낱말로 고름(달력 넘김 · 계기판 · 주유 · 기어 · 엔진 · 스프레이). 칸이 켜지기 0.04초 전, 크기 0.45, 한 영상에 같은 소리 반복 없음.
- 차 한 대만 다르게 하려면 cfg `CARD_SFX`·`CARD_SFX_VOL`. 엔딩 카드는 공개 팝. ASMR판은 효과음 없음(`be_locked_rules.json`).
- 근거·라이선스표: `docs/shortform/card-sfx-rules-v1.md`.

## 5. 사실 규칙
- 칸·문장은 기록부·카히스토리·딜러 글에 있는 사실만. 없는 숫자 금지.
- 금지 말(규칙 `never`): 무사고 · 완벽 · 문제없음 · 걱정 없습니다. 「있음」을 숨기지 않는다.
- 차량번호·차대번호·제시번호·검사자 칸은 잘라 쓰지 않는다. 기록부 주행거리(점검 당시)와 딜러 글(현재)이 다르면 딜러 글 숫자를 말한다.

## 6. 검사
1. `photo_listing/check_cfg.py` — 카드 루틴(첫 문장 「요약합니다」, 줄 공개 reveal, warn은 「다만」, 금지 말).
2. `photo_listing/fact_check.py` → 렌더 → `check_render.py` + `edit_gate.py post <영상> --plates` + `check_be.py <영상>`.
3. 정지컷(`still.py`)으로 카드 아랫선과 자막이 겹치지 않는지, 줄이 말과 같은 순간에 켜지는지 본다.

## 7. 알려진 공백 (2026-12-21)
- 기법 사전(`techniques.json`)은 SG-CARD-INSPECT·INSURE·SPEC을 「계획」, SG-CARD-BASIC을 「칩 한 줄만」이라고 적고 있지만, `report_cut.py`에는 report·insurance·spec·overview 카드가 이미 있다. 사전이 낡았다.
- 말하기 루틴 규칙은 성능점검 카드만 있다(차량 정보·제원·보험 문장 틀 없음).
- 전기차 연료 줄 충전 소리 없음.
- 실촬영 영상판(ED-SIMPLE, `g350_v8_render.py`)에서 카드 컷을 쓰는 코드는 확인하지 못했다. 지금은 사진판(`common.py`) 기준.

## 8. 기록
규칙을 바꾸면 규칙 파일 → `techniques.json`(버전 = CHANGELOG 맨 위) → `shortform-kit/CHANGELOG.md` → `shortform-kit/catalog/build.py` → 커밋 → 노션 한 줄. 병합·배포는 사용자가 말할 때만.
