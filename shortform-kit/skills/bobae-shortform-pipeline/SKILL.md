---
name: "bobae-shortform-pipeline"
description: "보배드림 매물 숏폼 자동 제작을 시작할 때 맨 먼저 쓰는 길잡이 — 편집 유형 고르기, 규칙 파일·기준 영상 위치, P01~P15 흐름, 출고 전 3단계 검사, 맡길 세부 스킬을 정한다."
---

# 보배드림 숏폼 자동 제작 파이프라인 (길잡이)

저장소: bobaekimboae/bobaedream. 정본은 `shortform-kit/` 폴더 하나다(2026-11-25 사용자 결정). 노션·시트·매뉴얼 화면은 보기용 사본이다. 이 스킬은 숫자를 적지 않는다. 숫자는 규칙 파일에만 있다.

## 0. 시작 전에 읽는 순서
1. `shortform-kit/README.md` — 원칙·단일 기준 지도·편집 유형·흐름·어긋난 것(10장)
2. `shortform-kit/SKILLS-INDEX.md` — 기준 영상과 스킬 S1~S14
3. `shortform-kit/CHANGELOG.md` 맨 위 3개 · `LESSONS.md`(특히 L37: 기준보다 나빠진 1회차)
4. 아래 2장에서 고른 세부 스킬

담당: 숏폼 자동 편집 실무 = 클로드코드 로컬(2026-12-08 위임), 총괄 = 부의장. 촬영 키트(`nuxt-shootkit/`)·블랙박스 릴스 키트는 범위 밖.

## 1. 바꾸지 않는 원칙
1. 사실만: 대본·칩·카드 값은 매물 원장과 화면에 보이는 것만. 「무사고」 단정·할부 금액·지어낸 수치 금지.
2. 차를 다르게 보이게 하지 않음: 자르기·이동·확대·흐린 채움·어둡게 하기만. 보정·배경 지우기·AI 이미지→영상 금지.
3. 번호판은 가리지 않고 개인 연락처만 가림. 차량번호·전화번호를 자막·대사·노션·시트에 쓰지 않음.
4. 코드네임은 BMW·벤츠·포르쉐만.
5. 그래픽은 원본 자산만(노션 원본 SVG 칠 판 같은 배율, Fluent 3D). 늘이기·새로 그리기 금지.
6. 소리는 자체 생성(일레븐랩스 상업 요금제)·CC0만.
7. 남의 영상(AS24·나세르)은 저장소에 넣지 않음. 분석만.
8. 크레딧 드는 생성(음성·영상)은 한 번만 만들고 확인. 재시도로 반복 호출 금지.
9. 규칙 값·병합·배포는 사용자(또는 부의장)가 말할 때만.

## 2. 편집 유형 고르기 → 맡길 스킬
| 소재 · 목적 | 유형 | 세부 스킬 |
|---|---|---|
| 촬영 영상, 분위기·속도감 | `ED-SIMPLE` 벨기에 | `bobae-as24-be-edit`(벨기에 값·낡은 값·검사) → `bobae-be-skeleton-video-edit`(만드는 순서) + `bobae-be-rules-lock` |
| 촬영 영상, 사양·가격을 또박또박 | 네덜란드판 `bobae_nl` — **출고 렌더러 없음(비교본만)**, 출고하려면 사용자에게 먼저 말함 | `bobae-as24-nl-be-edit` (옛 `bobae-as24-nl-caption-edit`의 렌더 명령은 돌지 않음) |
| 촬영 영상, 컷마다 기능 설명 | 나세르형 | `bobae-feature-cut-shorts` |
| 사진만 있는 매물 | `ED-PHOTO` | `bobae-photo-shorts-be` (`bobae-photo-listing-shorts`는 비교용 옛 절차) |
| 시트·휠·숫자 표시 | 보조 | `bobae-seat-number-visuals` |
| 부위 3D 스티커 · 부위 당기기 | 보조 | `bobae-part-stickers` · `bobae-part-zoom-keyframes` |
| 도구 고르기·라이선스 | 보조 | `bobae-shortform-tools` |
| 참고 릴스 대본·수집 | 보조 | `reels-speech-to-text` · `sheet-shorts-to-drive` |

정보 카드 컷(기본정보 → 성능 점검 → 보험 이력 → 타임라인 → 옵션 → 추가 옵션 → 특징 → 판매자 설명)은 필수가 아니다. 데이터가 있는 카드만, 값이 null이면 줄을 뺀다(null ≠ 0). 타임라인 날짜를 지어내지 않는다. 근거: 프로젝트 문서 「카드정보 컷 제작 매뉴얼 v2」, `photo_listing/card_routine_rules.json`.

## 3. 값이 있는 곳 (겹치면 더 좁은 파일이 이긴다)
| 무엇 | 파일 |
|---|---|
| 화면·소리 공통 값, 사용자 확정 목록 | `scripts/shortform/be_locked_rules.json` (`user_locked`) |
| 유형별 렌더러·필수 기법·금지·검사 | `scripts/shortform/edition_lock.json` |
| 영상판 옵션 기법 T01~T08 | `scripts/shortform/video_listing/feature_edit_rules.json` |
| 사진판 옵션 표시 · 부위 당기기 | `scripts/shortform/photo_listing/option_visual_rules.json` · `part_zoom_rules.json` |
| AS24 칩 배치 | `scripts/shortform/as24_edit_rules.json` |
| NL·BE 판 설정 | `scripts/shortform/sag_reel_v1.py` `EDIT_PRESETS` |
| 기법 사전 | `shortform-kit/catalog/techniques.json` (사전에 없는 기법은 쓰지 않음) |
| 자산 | `public/assets/shortform/`(brush-fill · sfx · bgm · sticker-art), 글꼴 `scripts/shortform/fonts/` |

문서 숫자와 규칙 파일이 다르면 규칙 파일이 맞다. 칩 「파랑 #306BD9」가 적힌 문서는 낡은 값이다.

## 4. 기준 영상 (이것보다 나빠지면 실패)
| 유형 | 기준 | 렌더러 · 입력 |
|---|---|---|
| ED-SIMPLE | G350 버전 1 `public/shortform-samples/g350-v1/` (70초), 기록 v13 커밋 `771f02708` | `video_listing/g350_v8_render.py` + `g350_v5_lib.py`, `samples/g350_input.json` · `g350_edit.json` |
| ED-PHOTO | 서울오토갤러리 콰트로포르테 v6 · E250 · NX 350h | `photo_listing/common.py` · `sag_auto.py`, 차 폴더 `cfg.py` · `listing.json` |

환경 확인: `scripts/shortform/video_listing/g350_reproduce.sh` — v13 재현(환경 확인)이다. 화소 차이 0이면 이 컴퓨터의 렌더 환경이 맞다는 뜻이고, 버전 1 비교는 출고 전 `release_checklist.py`의 나란히 그림으로 한다.

## 5. 만드는 흐름 P01~P15
| 단계 | 하는 일 | 도구 |
|---|---|---|
| P01 | 매물 사실 | 매물 원장(시트 → 이후 Laravel API) · `make_job.py` · `job_fact_check.py` |
| P02 | 소재 정리 | 사진 부위 이름표 `mkcfg.py` / 영상 컷 시간표 · 부위 추적 `g350_track.py`(OWLv2 `part_anchor.py`, VitTrack, SigLIP 2 `auto/shot_tagger.py`) |
| P03 | 대본 | 합니다·요 섞은 구어, 한 문장 = 한 부위, 사진판 `narration_rules` |
| P04 | 음성 | ElevenLabs 한국어 남성 1회 생성(`generations_count: 1`) |
| P05 | 낱말 시각 | 대본 있음: `scripts/shortform/photo_listing/align_script.py`(Qwen3-ForcedAligner) / 대본 없음: faster-whisper large-v3-turbo `tr.py` · `transcribe_words.py` |
| P06 | 기법 고르기 | 영상 `feature_edit_planner.py`, 사진 `auto_visuals.py` · `part_zoom.py`, AS24 `as24_edit_planner.py` — 차종이 아니라 조건으로 고름 |
| P07~P12 | 그리기·소리 섞기 | 유형별 렌더러 → 영상 + `영상.mp4.plan.json` |
| P13 | 합치기·음량 | FFmpeg, H.264 1080×1920 30fps, 음량은 `be_locked_rules.json` audio |
| P14 | 출고 전 검사 | 6장 |
| P15 | 올리기 | 휴대폰 공유창(촬영키트), 이후 채널 API |

시작 전 `python3 scripts/shortform/edit_gate.py pre <유형> <렌더러>`.

## 6. 출고 전 검사 — 3단계 모두 통과해야 전달
1. `python3 scripts/shortform/edit_gate.py post 영상.mp4 --plates`
2. `python3 scripts/shortform/check_be.py 영상.mp4` (칩 여백은 `video_listing/chip_margin_check.py`)
3. 기준 영상과 같은 시각 화면을 나란히 뽑아 눈으로 비교: 길이 ±10% · 첫 화면 차 전체 · 말하는 부위 = 화면 부위 · 기준에 있던 기법이 빠지지 않음.

1·2만 통과하면 「규칙 통과」, 3까지 통과해야 「품질 통과」라고 보고한다. 비교 그림을 같이 보낸다.

## 7. 알려진 공백 (README 10장, 2026-12-08)
- 영상판 렌더러가 차마다 따로 있음 → 공용 렌더러 + 차마다 입력 파일 하나로(ROADMAP 12)
- `sag_reel_v1.py`(NL·BE 릴스)는 `.plan.json`을 남기지 않아 칩 검사 일부가 안 돈다
- 사진판 칩 칠이 옛 방식, `.plan.json`·사실 검사 없음
- 국토부 타임라인 카드는 실제 응답으로 검증 전
이 공백을 「통과」로 보고하지 않는다.

## 8. 기록·전달
- 브랜치 + 초안 PR. main 직접 푸시 금지. 병합·배포는 사용자가 말할 때만.
- 좋은 안이 나오면 고정 순서: 규칙 파일 → 기법 사전 → `CHANGELOG.md` → `build.py` 통과 → 커밋 → 노션 한 줄.
- 결과 영상 이름은 영문 `bobae_<차>_<판>_rNN.mp4`, 구글 드라이브(`숏폼샘플/결과/`)에 올려 링크. 원드라이브 안 씀.
- 에이전트 의견은 회의장 시트 회의록(append만), 작업 기록은 노션. 실제 개발팀 질문은 슬랙으로 따로.
- 보고는 한국어, 쉬운 말.