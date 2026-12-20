---
name: "bobae-as24-be-edit"
description: "보배드림 매물 숏폼을 오토스카우트24 벨기에판(bobae_be)으로 편집할 때의 세부 규칙 — 벨기에 원본 특징, 우리 확정 값 위치, 낡은 값 정리, 영상·사진 갈래, 출고 검사. 판 고르기는 bobae-as24-nl-be-edit, 시작은 bobae-shortform-pipeline."
---

# 오토스카우트24 벨기에판 편집 (bobae_be)

숏폼 작업의 시작점은 `bobae-shortform-pipeline`(길잡이)이고, 판 고르기는 `bobae-as24-nl-be-edit`, 이 스킬은 벨기에판 세부(원본 특징·확정 값 위치·낡은 값)를 맡는다. 분위기·속도감으로 보여 주는 판이다. 사양·가격을 또박또박 보여 줄 때는 네덜란드판(`bobae-as24-nl-be-edit` — 옛 `bobae-as24-nl-caption-edit`는 비교용 렌더러를 출고처럼 안내해 낡음), 컷마다 기능 설명은 나세르판(`bobae-feature-cut-shorts`)을 쓴다. 숏폼 전체 흐름은 `bobae-shortform-pipeline`.

이 스킬은 숫자를 새로 정하지 않는다. 숫자는 `scripts/shortform/be_locked_rules.json`에만 있고, 이 문서와 다르면 그 파일이 맞다. 확인 기준: 2026-12-21, main 02c156910, 규칙 파일 v1.1(2026-11-22), 판 잠금 v1.4(2026-12-21). 정본: 저장소 사본 `shortform-kit/skills/bobae-as24-be-edit/SKILL.md`. 고칠 때는 사본 먼저, 계정 스킬은 사본에서 복사(회의록 1723).

## 1. 벨기에 원본은 이렇게 생겼다 (분석만, 원본은 쓰지 않음)
근거: `docs/shortform/as24-nl-be-edit-manual-v4.md` 1~5장(벨기에 100편).
- 길이 중간값 30초, 분당 컷 21.2개, 한 장면 약 1.9초 — 네덜란드(38초, 2.6초)보다 빠르다.
- 배경음악 있는 영상 71/100. 효과음은 영상당 중간값 1번으로 적다. 음악이 없으면 3번 안팎.
- 첫 2초: 차명 한 낱말(또는 가격)만 노랑 칩, 나머지는 흰 큰 글자, 화면 위 15~35%.
- 칩: 노랑 붓띠 + 검정 글자. 숫자도 붓띠 칩 안에 넣는다. 숫자 칩이 뜬 장면에서는 말 자막을 숨긴다.
- 말 자막: 보통 글씨 + 그림자형(대문자 + 테두리형도 섞임), 말하는 낱말만 노랑.
- 끝: 댓글·팔로우 유도 문구 뒤 로고가 영상 위에서 커진다. 위아래 2~3단 나눔 화면도 가끔 쓴다(우리는 아직 기본에 넣지 않음).

## 2. 보배드림 벨기에판 확정 값 (어디에 있나)
| 무엇 | 확정 내용 | 위치 |
|---|---|---|
| 색 | 노랑 한 색(붓칠 칩·말하는 낱말), 다른 강조색 금지 | `be_locked_rules.json` color |
| 말 자막 | 흰 글자 + 그림자, 높이 고정, 말하는 낱말만 노랑, 바로 등장, 컷 뒤 잠깐 비움, 자막에 칠 없음 | 같은 파일 caption |
| 포인트 칩 | 노션 원본 칠을 같은 배율로만(fill_fit), 기울기 0, 가로 가운데, 모든 칩 같은 글자 크기·같은 자리(영상판 부위 이름 칩은 화살표로 부위를 따라감, 매뉴얼 v4 10·11장), 글자 = 말한 낱말, 컷을 넘지 않음 | 같은 파일 chip · `public/assets/shortform/brush-fill/as24-theme/` |
| 첫 컷 브랜드 칩 | 노션 「테마 바탕색 430_239」 판 하나만(판 자체가 기울어 있음, 글자는 수평), 같은 줄에 흰 큰 모델명 | chip.title_plate |
| 칩 자리 | 사진판·릴스판 위쪽 줄과 영상판(옵션 편집) 위쪽 줄이 다르다 | chip.y_top_px · y_top_px_feature_video |
| 아이콘 | 칩 오른쪽 끝에 붙는 Fluent 3D만. 따로 뜨는 이모지 스티커 금지 | icon |
| 효과음 | 빈도는 네덜란드식, 종류는 나세르식(딩·쿵·휙·팝·비유음), 겹치면 우선순위 앞쪽만, 끝 로고·단순 컷에는 넣지 않음. 사진판은 SFX_RICH 예외, ASMR판은 효과음 없음 | sfx (2026-11-22 확정) |
| 음량 | 목표 LUFS와 최대 크기 | audio |
| 끝 화면 | 보배드림 로고 커짐 또는 딜러 명함 카드 | end · `edition_lock.json` required |
| 사용자 확정 목록 | 묻지 않고 바꾸지 않는다 | `user_locked` |

## 3. 낡은 값 — 보이면 쓰지 않는다
| 낡은 값 | 적혀 있는 곳 | 지금 |
|---|---|---|
| 칩 파랑 `#306BD9` + 흰 글자 | 매뉴얼 v4 6장, `as24-two-editions-v1.md`, 코드 `as24_edit_rules.json` styles.bobae · `brushfill.py` 기본색 · `sag_reel_v1.py`(비교용) | 노랑 붓칠 + 검정 글자 (`as24-style-chip-edit` 스킬은 이미 노랑) |
| 칩 반시계 2.7°, 붓 테이프 5.7° | 매뉴얼 v4 6장 | 기울기 0(첫 컷 브랜드 판만 예외) |
| 노랑 `#EEEF05`·`#F7EC38`, 자막 높이 64%·67% | 매뉴얼 v4·교본 v3·자막 규칙 v2 | 규칙 파일 값 |
| 효과음 「음악 있으면 1번·한 종류·팝 20% 최대 3번·간격 1.0초」 | 매뉴얼 v4 6장, `as24-style-sfx`(경고 표시함) | 2026-11-22 폐지, 규칙 파일 sfx |
| 기준 영상 G350 v13 | 옛 판 잠금·옛 `release_checklist.py`, 매뉴얼 v4 12장 이전 판 | G350 버전 1 `public/shortform-samples/g350-v1/g350-v1.mp4`(v13 + 번호판·안전영역 3곳 수정). 판 잠금 v1.4(2026-12-21)에 반영, v13은 기록 |

## 4. 소재에 따라 갈래를 고른다
| 소재 | 판 | 렌더러 | 세부 스킬 |
|---|---|---|---|
| 촬영 영상 | `ED-SIMPLE` | `scripts/shortform/video_listing/g350_v8_render.py` | `bobae-be-skeleton-video-edit` |
| 사진만 | `ED-PHOTO` | `scripts/shortform/photo_listing/common.py` | `bobae-photo-shorts-be` |

`sag_reel_v1.py`의 `EDIT_PRESETS['bobae_be']`는 **비교용(출고 금지)**이다. `SAG_COMPARE=1`을 줘야 돌고, 판 잠금 `compare_only`라 `edit_gate.py`가 실패시킨다. `video_listing/listing_video_render.py`(원본 순서판)도 비교용이다.

시트·휠·숫자 표시는 `bobae-seat-number-visuals`, 부위 스티커·당기기는 `bobae-part-stickers` · `bobae-part-zoom-keyframes`.

## 5. 순서
1. 사실: 매물 원장 값만(제조사·모델·연식·연료·주행·가격·옵션). 코드네임은 BMW·벤츠·포르쉐만. 「무사고」 단정·할부 금액·지어낸 수치 금지. 번호판은 가리지 않고 개인 연락처만 가린다. 영상판은 `video_listing/job_fact_check.py`, 사진판은 초안 `photo_listing/sag_auto.py` · 사실 검사 `photo_listing/fact_check.py`.
2. 대본: 한 문장 = 한 부위 = 그 부위 장면 = 칩 하나. 30초 안팎(영상판은 기준 영상 길이 ±10%).
3. 음성: ElevenLabs 1회 생성(판 잠금의 목소리·모델). 받아쓰기는 시각만, 글자는 대본 글자.
4. 시작 관문: `python3 scripts/shortform/check_be.py --code`(렌더 코드 값 = 규칙 파일) → `python3 scripts/shortform/edit_gate.py pre <판> <렌더러>`.
5. 장면: 영상판은 말하는 부위가 보이는 구간을 골라 잘라 붙인다(원본 순서·길이 그대로 금지). 첫 화면은 차 전체.
6. 렌더 → 영상 옆 `영상.mp4.plan.json`.
7. 검사(6장).

## 6. 출고 전 검사 — 통과 전에는 전달하지 않는다
1. `python3 scripts/shortform/edit_gate.py post 영상.mp4 --plates` (번호판을 칩이 덮지 않는지)
2. `python3 scripts/shortform/check_be.py 영상.mp4`
3. 영상판: `python3 scripts/shortform/release_checklist.py 영상.mp4`(기본 기준 = 버전 1). 이 한 번이 1·2를 함께 돌린다. 종료 코드 0은 자동 항목만 통과했다는 뜻이고, 표의 「사람 확인」 항목(첫 화면이 차 전체 · 말하는 부위 = 화면 부위 · 사실만)은 `영상.mp4.golden.png`를 사람이 보고 판정한다. 체크리스트와 그림을 보고에 붙인다.
4. 사진판: 판 잠금 `checks` 순서대로 `photo_listing/check_cfg.py` → `fact_check.py` → `check_render.py`, 그리고 기준 영상 서울오토갤러리 E250 자동판(02aed754a)과 같은 시각 화면을 나란히 본다. `release_checklist.py`는 영상판 기준이라 쓰지 않는다.

1·2만 통과하면 「규칙 통과」, 영상판은 3(사람 확인 포함), 사진판은 4까지 통과해야 「품질 통과」라고 보고한다.

## 7. 알려진 공백 (이것을 「통과」로 보고하지 않는다)
- 사진판 칩 칠이 옛 방식이다(`shortform-kit/README.md` 10장).
- 벨기에식 나눔 화면·빈 띠 먼저 깔리는 등장은 아직 구현하지 않았다.
- `as24_edit_planner.py --style bobae`가 읽는 `as24_edit_rules.json` styles.bobae는 아직 파랑 칩(2026-11-08 값)이다. 이 계획기 결과를 벨기에판에 쓸 때는 색을 규칙 파일 값으로 덮어야 한다(코드 정리 전).
- `sag_reel_v1.py`의 주석은 아직 「영상 매물 판은 listing_video_render.py 하나」라고 적혀 있다(11-23 판 잠금에서 g350_v8_render로 되돌림, 주석만 낡음).

## 8. 금지
원본(AS24) 영상·음악·목소리·효과음 사용·재게시 · 캡컷 등 다른 앱 효과음 · 차 보정·배경 바꾸기(자르기·이동·확대·흐린 채움만) · 노랑 외 강조색 · 칩 기울이기(브랜드 판 제외) · 자막 칠 · 따로 뜨는 이모지 · 규칙 값을 사용자 말 없이 바꾸기.

## 9. 기록
결과 영상은 영문 이름 `bobae_<차>_be_rNN.mp4`로 구글 드라이브에 올린다(원드라이브 안 씀). 규칙을 바꿨다면 규칙 파일 → 기법 사전(`techniques.json` 버전 = CHANGELOG 맨 위) → `shortform-kit/CHANGELOG.md` → `shortform-kit/catalog/build.py` → 커밋 → 노션 한 줄 순서. 병합·배포는 사용자가 말할 때만.