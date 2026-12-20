---
name: "bobae-as24-nl-be-edit"
description: "보배드림 매물 숏폼을 오토스카우트24 네덜란드판·벨기에판으로 편집할 때 — 판 고르기, 값 위치, 출고 렌더러 vs 비교용, 출고 전 검사 순서."
---

# 오토스카우트24 네덜란드·벨기에 편집 (보배드림)

기준 확인: 2026-12-21, bobaekimboae/bobaedream main 1eefffb05. 커밋이 다르면 아래 파일을 먼저 다시 연다. 숫자는 기억으로 쓰지 않는다.

이 스킬은 **판 고르기와 네덜란드판**을 맡는다. 벨기에판으로 정해지면 세부 값·낡은 값 표·검사는 `bobae-as24-be-edit`을 따른다(두 스킬이 다르면 벨기에 내용은 그쪽이 우선).

## 0. 먼저 알 것 (가장 많이 틀린 곳)
- **출고하는 영상은 판 잠금 `scripts/shortform/edition_lock.json`의 렌더러로만 만든다.**
  - 실촬영 영상 매물 = `ED-SIMPLE`(벨기에 심플) → `video_listing/g350_v8_render.py`, 기준 영상 **G350 버전 1**(`public/shortform-samples/g350-v1/g350-v1.mp4`, `docs/shortform/g350-v1-agent-handoff.md`). 판 잠금 v1.4(2026-12-21)·`release_checklist.py` 기본값도 버전 1로 맞춤, v13은 기록.
  - 사진 매물 = `ED-PHOTO` → `photo_listing/common.py`.
- `sag_reel_v1.py`의 `EDIT_PRESETS['bobae_nl' | 'bobae_be']`는 **비교용(출고 금지)**이다. `SAG_COMPARE=1`을 줘야 돈다. 이걸로 만든 영상은 `edit_gate.py`가 실패시킨다.
- 네덜란드판은 아직 출고 렌더러(판 코드)가 없다. 네덜란드식으로 출고하려면 사용자에게 먼저 말하고, 판을 새로 잠글지는 사용자가 정한다.
- 옛 값은 쓰지 않는다: 매뉴얼 v4 6장 표·교본 v3·자막 규칙 v2의 「칩 파랑 #306BD9」, 「노랑 #EEEF05」, 「자막 62%·64%·67%」, 「벨기에 칩 반시계 2.7°」, 「효과음 간격 1.0초·음악 있으면 1번」은 모두 바뀌었다.

## 1. 판 고르기
| | 네덜란드판 `bobae_nl` | 벨기에판 `bobae_be` |
|---|---|---|
| 언제 | 사양·가격을 또박또박(정보 중심) | 외관·분위기·속도감(감성 중심) |
| 말 자막 | 흰 굵은 글자 + 검정 테두리, 말하는 어절만 노랑, 톡 등장 | 흰 글자 + 그림자, 말하는 어절만 노랑, 바로 등장, 컷 뒤 0.3초 비움 |
| 칩 | 검정 평면 상자 + 노랑 글자, 기울기 0 | 노랑 붓칠(노션 원본 판, 같은 배율만) + 검정 글자, 기울기 0. 첫 컷 브랜드 칩만 430_239 판(판 자체 기울기) |
| 큰 숫자 | 노랑 큰 숫자, 자막 위에 함께 | 3D 큰 숫자, 떠 있는 동안 말 자막 숨김 |
| 장면 | 약 2.5초, 칩 뜨는 구절 장면을 먼저 남김 | 영상(ED-SIMPLE): 말하는 부위 장면을 골라 붙임(원본 순서·길이 고정 금지), 기준(버전 1) 길이 ±10%(약 63~77초). 사진(ED-PHOTO): 켄번스, 30초 안팎 |
| 소리 | 딩, 배경음 작게 | 쇼룸 배경음 + 딩·쿵·휙·팝(빈도는 네덜란드식) |
| 끝 | 보배드림 로고 커짐 | 영상: 로고 커짐 또는 딜러 명함 카드 · 사진: 끝 화면 + 딜러 칩·로고(end_dealer 필수) |

사용자가 판을 말하지 않았고 실촬영 영상이면 출고 가능한 벨기에판(ED-SIMPLE)으로 한다.

## 2. 값이 있는 곳
| 무엇 | 위치 |
|---|---|
| 벨기에판 숫자 단일 기준(색·칩·자막·효과음·음량·사용자 확정) | `scripts/shortform/be_locked_rules.json` |
| 판별 렌더러·필수 기법·금지 | `scripts/shortform/edition_lock.json` |
| 네덜란드판 설정(비교용) | `scripts/shortform/sag_reel_v1.py` `EDIT_PRESETS['bobae_nl']` |
| 칩 배치·띠·부위 쪽 | `scripts/shortform/as24_edit_rules.json` (`styles.bobae_nl` · `bobae_be`) |
| 옵션 표시·실촬영 기법 | `photo_listing/option_visual_rules.json` · `video_listing/feature_edit_rules.json` |
| 붓칠 원본(수정 금지) | `public/assets/shortform/brush-fill/as24-theme/` |
| 근거 문서 | `docs/shortform/as24-nl-be-edit-manual-v4.md`(9~12장이 최신) · `as24-two-editions-v1.md` · `as24-sfx-rules-v1.md` |

문서와 규칙 파일 숫자가 다르면 규칙 파일·코드가 맞다.

## 3. 순서
1. **사실**: 매물 정보에 있는 것만(제조사·모델·연식·주행·연료·가격·옵션). 코드네임은 BMW·벤츠·포르쉐만. 「무사고」·할부 금액·지어낸 수치 금지. 번호판은 가리지 않고 개인 연락처만 가린다.
2. **대본**: 합니다체, 한 문장 = 한 부위 = 그 부위 장면 = 칩 1개.
   - 영상(ED-SIMPLE): 초안 `video_listing/make_job.py`, 사실 검사 `video_listing/job_fact_check.py`.
   - 사진(ED-PHOTO): 초안 `photo_listing/sag_auto.py`, 사실 검사 `photo_listing/fact_check.py`.
3. **음성**: `edition_lock.json`의 판별 `voice` 기본값을 쓰되 바꿀 수 있고 영상마다 기록한다(회의록 1724, ED-SIMPLE 기본 = ElevenLabs eleven_v3 · Taehyung · 1회 · 합니다체). 재시도로 반복 호출 금지. 받아쓰기(faster-whisper)는 시각만, 글자는 대본 글자.
4. **렌더 전 관문**: `python3 scripts/shortform/edit_gate.py pre <판> <렌더러>`.
5. **렌더**: 판 잠금의 렌더러로. 네덜란드판 비교본만 `SAG_COMPARE=1 SAG_EDIT=bobae_nl python3 scripts/shortform/sag_reel_v1.py …`.
6. **출고 검사 — 판마다 다르다** (`edition_lock.json`의 `checks`가 기준):
   - 영상(ED-SIMPLE): `python3 scripts/shortform/release_checklist.py 영상.mp4`(기본 기준 = 버전 1) — check_be · edit_gate post · 기준 나란히를 돌리고 `영상.mp4.checklist.md`·`영상.mp4.golden.png`를 남긴다. **종료 코드 0이 아니면 전달·배포 금지.** `--accept`는 사람이 화면을 직접 보고 오탐이라고 판단한 것만.
   - 사진(ED-PHOTO): release_checklist는 쓰지 않는다(영상판 G350 버전 1 기준이라 길이·나란히 비교가 맞지 않음). `photo_listing/check_cfg.py` → `fact_check.py` → `check_render.py` + `edit_gate.py post` + `check_be.py`, 기준 영상은 서울오토갤러리 E250 자동판(02aed754a).
7. **눈으로 확인**: 기준 영상과 같은 비율 시각을 나란히 보고, 첫 화면이 차 전체인지, 말하는 부위 = 화면 부위인지, 칩이 말 끝난 뒤 오래 남지 않는지.

## 4. 금지
- 따로 뜨는 이모지 스티커(칩 옆 Fluent 3D 아이콘은 허용) · 노랑 외 강조색 · 자막에 붓칠 · 칩 기울이기(첫 컷 브랜드 판 제외).
- 원본 보정·배경 바꾸기(자르기·이동·확대·흐린 채움만) · 원본 AS24 영상·음악·목소리 재게시 · 다른 앱 효과음.
- 규칙 값을 사용자 말 없이 바꾸기 — 바꿀 때는 `be_locked_rules.json` 한 파일만 고치고 `check_be.py --code`로 확인.

## 5. 보고
- 「규칙 통과」(check_be·edit_gate)와 「품질 통과」(기준 영상 비교까지)를 나눠 쓴다. 비교 이미지를 같이 보낸다.
- 영상 파일 이름은 영문. 커밋은 해도 되고, 병합·배포는 사용자가 「배포해」라고 한 뒤에만.
- 끝줄: `브랜치 / 커밋 해시 / 상태`.

## 6. 알려진 공백 (2026-12-21)
- 기존 `bobae-as24-nl-caption-edit` 스킬은 `sag_reel_v1.py`로 바로 렌더하라고 적혀 있다(낡은 안내). 두 스킬이 다르면 이 스킬을 따른다.
- 네덜란드판 출고 렌더러 없음(비교용만).
- `sag_reel_v1.py`는 `.plan.json`을 남기지 않아 check_be 칩 검사 일부가 안 돈다.
- 시작 질문·댓글 유도 끝 문구는 관찰만 했고 코드에 없다.