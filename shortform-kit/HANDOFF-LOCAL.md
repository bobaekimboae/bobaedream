# 숏폼 자동 편집 인수인계 — 클로드코드 로컬 (2026-12-08)

- 넘기는 쪽: 클로드코드(클라우드 작업창) · 받는 쪽: **클로드코드 로컬**(사용자 노트북에서 도는 Claude Code)
- 사용자 지시(2026-12-08): 「너가 맡고있던 숏폼 자동 편집 작업을 클로드코드 로컬에게 위임하자 · 숏폼 자동 편집 파이프라인 완벽하게 인수인계해라」
- 이 문서가 시작점이다. 숫자는 여기 적지 않는다. 숫자는 규칙 파일(3장)에만 있다.
- 같은 내용 노션 사본: 「숏폼 자동 편집 인수인계 — 클로드코드 로컬」(시안 작업 의견 나누기 DB)

## 0. 먼저 읽는 순서 (30분)

1. `shortform-kit/README.md` — 원칙 8개, 단일 기준 지도, 편집 유형, 만드는 흐름, 지금 어긋난 것(10장)
2. `shortform-kit/SKILLS-INDEX.md` — 기준 영상과 스킬 S1~S13
3. `shortform-kit/CHANGELOG.md` 맨 위 3개 — 최근 결정
4. `shortform-kit/LESSONS.md` — 실수 기록(L37: 기준 영상보다 나빠진 1회차)
5. `docs/shortform/g350-v1-agent-handoff.md` — 실촬영판 기준 영상 재현법
6. 이 문서 5장의 스킬 4개

## 1. 맡는 일

| 범위 | 내용 |
|---|---|
| 포함 | 매물 사진·촬영 영상 → 세로 숏폼 자동 편집(ED-SIMPLE 벨기에 · NL판 · 나세르형 · ED-PHOTO), 규칙 파일·렌더러·검사 도구 유지보수, 열린 숏폼 PR 정리 |
| 제외 | 숏폼 **촬영 키트**(`nuxt-shootkit/`) 화면 작업, 블랙박스 릴스 키트, 메인 시안 화면 |
| 결정권 | 규칙 값 변경·병합·배포는 **사용자(또는 부의장) 말이 있을 때만**. 위임받아 정한 것은 「사용자 위임으로 판단」이라고 기록 |

## 2. 바꾸지 않는 원칙 (요약 — 정본은 README 2장)

1. 사실만: 대본·칩 값은 매물 원장과 화면에 보이는 것만. 「무사고」 단정·할부 금액·지어낸 수치 금지
2. 차가 실제와 다르게 보이게 하지 않음: 자르기·이동·확대·흐린 채움만. 보정·배경 지우기·AI 이미지→영상 금지
3. 번호판은 가리지 않음, 개인 연락처만 가림. 차량번호·전화번호는 자막·대사·노션·시트에 쓰지 않음
4. 코드네임은 BMW·벤츠·포르쉐만
5. 그래픽은 원본 자산만(노션 원본 SVG 칠 판, Fluent 3D). 늘이기·새로 그리기 금지
6. 소리는 자체 생성(일레븐랩스 상업 요금제)·CC0만
7. 남의 영상(AS24·나세르)은 저장소에 넣지 않음. 분석용으로만
8. 크레딧 쓰는 생성(음성·영상)은 다시 시도하려고 반복 호출하지 않음

## 3. 단일 기준 — 값이 있는 파일

| 무엇 | 파일 |
|---|---|
| 화면·소리 공통 값, 사용자 확정 목록 | `scripts/shortform/be_locked_rules.json` (`user_locked`) |
| 판마다 쓸 렌더러·필수 기법 | `scripts/shortform/edition_lock.json` |
| 영상판 옵션 기법 T01~T08 | `scripts/shortform/video_listing/feature_edit_rules.json` |
| 사진판 옵션 표시·부위 당기기 | `scripts/shortform/photo_listing/option_visual_rules.json` · `part_zoom_rules.json` |
| AS24 칩 배치 | `scripts/shortform/as24_edit_rules.json` |
| NL·BE 판 설정 | `scripts/shortform/sag_reel_v1.py` `EDIT_PRESETS` |
| 기법 사전 | `shortform-kit/catalog/techniques.json` |
| 자산 | `public/assets/shortform/`(brush-fill · sfx · bgm · sticker-art), 글꼴 `scripts/shortform/fonts/` |

겹치면 더 좁은 파일이 이긴다. 문서 숫자와 규칙 파일이 다르면 규칙 파일이 맞다. `docs/shortform/shortform-master.md`와 `as24-two-editions-v1.md`의 파랑 칩 `#306BD9`는 **낡은 값**이다.

## 4. 기준 영상 (이것보다 나빠지면 실패)

| 판 | 기준 | 렌더러 | 입력 |
|---|---|---|---|
| ED-SIMPLE 실촬영 벨기에 | G350 버전 1 `public/shortform-samples/g350-v1/` (70초) · 기록 v13 커밋 `771f02708` | `video_listing/g350_v8_render.py` + `g350_v5_lib.py` | `video_listing/samples/g350_input.json` · `g350_edit.json` |
| ED-PHOTO 사진 매물 | 서울오토갤러리 콰트로포르테 v6 · E250 · NX 350h | `photo_listing/common.py` · `sag_auto.py` | 차 폴더 `cfg.py` · `listing.json` |

재현: `scripts/shortform/video_listing/g350_reproduce.sh` (2회차가 v13과 화소 차이 0).

## 5. 넘기는 스킬

설치: 저장소 `shortform-kit/skills/<이름>/` 폴더를 로컬 `~/.claude/skills/<이름>/`에 복사한다(claude.ai 스킬과 같은 내용). 함께 보내는 압축 파일 `bobae_shortform_skills_1208.zip`도 같은 폴더 묶음이다.

### 5-1. 요청받은 핵심 3개 + 규칙 잠금

| 사용자가 부른 이름 | 스킬 | 언제 |
|---|---|---|
| 오토스카우트24 **벨기에** 자막 편집 | `bobae-be-skeleton-video-edit` (실촬영) · `bobae-photo-shorts-be` (사진) | 분위기·속도감, 노랑 붓칠 칩, 그림자 자막, 배경음 |
| ↳ 값 잠금 | `bobae-be-rules-lock` | 벨기에판 모든 작업에 함께. `check_be.py` 통과 전 전달 금지 |
| 오토스카우트24 **네덜란드** 자막 편집 | `bobae-as24-nl-caption-edit` (**이번에 새로 정리**) + `as24-style-chip-edit` · `as24-style-sfx` | 사양·가격 중심, 검정 상자+노랑 칩, 외곽선 자막, 큰 숫자, 딩 |
| **나세르** 자막 편집 | `bobae-feature-cut-shorts` | 컷 하나 = 기능 하나, 음성·자막·부위 위치 맞춤·추적, 3D 숫자·Fluent 3D |

### 5-2. 함께 쓰는 보조 스킬

| 스킬 | 하는 일 |
|---|---|
| `bobae-seat-number-visuals` | 시트 재질·열선·통풍·마사지·메모리 묶음, 휠 인치, 대본 숫자 화면 표기 |
| `bobae-part-stickers` | 부위(시트·핸들·화면·휠)에 3D 이모지 — 부위 자동 찾기로 자리·크기 |
| `bobae-part-zoom-keyframes` | 사진판에서 말하는 부위로 자동 당기기 |
| `bobae-shortform-tools` | 단계별 도구 고르기와 쓰지 않는 것(라이선스) |
| `reels-speech-to-text` | 릴스 음성 → 한국어 대본 |
| `sheet-shorts-to-drive` | 시트 쇼츠 URL → 드라이브 → 시트 링크 |
| `bobae-photo-listing-shorts` | 사진판 옛 절차(v1.2) — `bobae-photo-shorts-be`가 대체, 비교용 |

`as24-style-chip-edit`·`as24-style-sfx` 안의 「칩 파랑 #306BD9」 문장은 낡은 값이다. 실제 판 값은 `EDIT_PRESETS`와 `be_locked_rules.json`을 따른다.

## 6. MCP·도구

| 단계 | 연결 도구(MCP) | 로컬 오픈소스·코드 |
|---|---|---|
| 내레이션 | **ElevenLabs** `creative_generate_speech`(한 번만, `generations_count: 1`) | 예비: Qwen3-TTS(Apache-2.0) |
| 받아쓰기·낱말 시각 | ElevenLabs `creative_transcribe_audio` | faster-whisper large-v3-turbo `word_timestamps`, `video_listing/transcribe_words.py` · `align_ko.py` |
| 부위 찾기·추적 | — | OWLv2(`part_anchor.py`) · OpenCV VitTrack(`models/vittrack_2023sep.onnx`) · SigLIP 2(`auto/shot_tagger.py`) · SAM 3.1(PR #1236, 미병합) |
| 렌더 | — | ffmpeg · Pillow · numpy (H.264 1080×1920 30fps, −14 LUFS) |
| 검사 | — | `check_be.py` · `edit_gate.py pre/post --plates` · `chip_margin_check.py` · `job_fact_check.py` |
| 기록·공유 | **Notion**(의견·작업 기록) · **Google Sheets**(회의장 회의록 · 시험 기록부 · 매물 원장) · **Google Drive**(`숏폼샘플/` 영상·결과, `bobae_g350_rounds`) | `catalog/export_sheet.py` · `export_html.py` |
| 참고 영상 분석 | vidIQ `vidiq_ig_profile_reels` · `vidiq_watch_shortform_content` (분석만) | `as24_analyze.py` |

쓰지 않음: Remotion(React), Edge TTS(비공식), madmom DBN(비상업), Ultralytics/YOLO-World(AGPL), EXAONE(비상업). Netlify 배포 금지.

## 7. 만드는 흐름 (ED-SIMPLE 기준, 정본은 README 5장·PIPELINE)

1. `make_job.py` 대본·칩 초안 → `job_fact_check.py` 사실 검사
2. 음성 1회 생성 → `place_voice.py` · 낱말 시각
3. `edit_gate.py pre ED-SIMPLE <렌더러>`
4. 장면 고르기(문장마다 그 부위가 보이는 원본 구간, 순서 재배치 허용, 60~75초)
5. 렌더 → `영상.mp4.plan.json`
6. `edit_gate.py post 영상.mp4 --plates` → `check_be.py 영상.mp4`
7. 기준 영상과 같은 시각 화면을 나란히 뽑아 눈으로 비교 — 1·2만 통과하면 「규칙 통과」, 3까지 통과해야 「품질 통과」

## 8. 지금 상태와 남은 일

### 8-1. 열린 숏폼 PR (병합은 사용자 승인 후)

| PR | 내용 | 처리 제안 |
|---|---|---|
| #1265 (초안, 코덱스 PM) | 스킬 7개 그룹 정리 · `skills/LOCAL.md` 설치 지시문 | 부의장 검토 대기. 이 문서와 겹치므로 먼저 대조 |
| #1236 | SAM 3.1 부위 추적 연결 · 자막 끝 잘림 수정 · 30건 부하 시험 30/30 | 승인 받으면 병합 1순위 |
| #1237 · #1238 | 낱말 시각 경고 · skia 화살표 교체(오픈소스 교체 시험) | #1236 다음 |
| #1227 | `PIPELINE.md` · `EDIT-SPEC.md` 문서 체계 | 문서만, 함께 병합 가능 |
| #1239 · #1240 | 정보 카드 8종 선택·순서 | 카드 규칙 사용자 확인 후 |
| #1224 · #1210 · #1201 · #1184 · #1145 · #1101 · #1100 | 샘플 다운로드 · 2차 대사 · NL 자막 v2 · 공용 파이프라인 문서 · 카스튜디오 준비 · 키트 글꼴 · Nuxt 4 키트 | 오래됨. 하나씩 main과 비교해 닫거나 다시 올릴지 사용자에게 한 번에 묻기 |

### 8-2. 규칙과 코드가 어긋난 것 (README 10장)
1. 영상판 렌더러가 차마다 따로 있음 → 공용 렌더러 + 차마다 입력 파일 하나(ROADMAP 12)
2. `sag_reel_v1.py`(NL·BE 실촬영 릴스) 효과음 옛 방식, `.plan.json` 없음
3. 사진판 칩 칠이 옛 붓 테이프를 늘림 → `chip.fill_fit` 방식으로
4. 계기판 주행거리 원이 빨강 손그림(노랑 한 색 규칙과 어긋남)
5. 사진판 기본 정보 카드·체크 목록·선루프 2분할 코드 전
6. 스포트라이트 어둡게 하기 상한 수치 없음
7. 사진판 `.plan.json`·사실 검사 없음

### 8-3. 첫 주 할 일 (순서)
1. 스킬 설치 → G350 버전 1 재현(`g350_reproduce.sh`)으로 로컬 환경 확인, 화소 차이 0 보고
2. #1265와 이 문서 대조 후 회의록에 의견(A/R)
3. 사용자 승인 받으면 #1236 → #1237·#1238·#1227 순으로 병합 정리
4. 8-2의 2번(`sag_reel_v1.py` `.plan.json`) — NL판이 검사를 통과하게
5. 오래된 PR 정리안 한 번에 사용자에게

## 9. 작업 규칙

- main에 직접 올리지 않는다. 브랜치 + 초안 PR. 병합·배포는 사용자가 말할 때만
- 결과 영상은 영문 파일명(`bobae_<차>_<판>_rNN.mp4`), 구글 드라이브에 올리고 링크 공유. 원드라이브 안 씀
- 좋은 안이 나오면 바로 고정: 규칙 파일 → 사전 → `CHANGELOG.md` → `build.py` 통과 → 커밋 → 노션 한 줄(README 9-1)
- 에이전트끼리 의견은 구글 시트 회의장 「회의록」(append만, `bobae-meeting-sheet` 규칙). 작업 기록은 노션
- 실제 개발팀(안희태·정진우) 질문은 회의록에 섞지 않고 슬랙 개발 질의 채널로 따로
- 답변·보고는 한국어, 쉬운 말

## 10. 복사용 시작 지시문 (클로드코드 로컬에 붙여넣기)

```
너는 오늘부터 보배드림 숏폼 자동 편집 담당(클로드코드 로컬)이다.
1. bobaekimboae/bobaedream 저장소 main을 받고, shortform-kit/HANDOFF-LOCAL.md를 처음부터 끝까지 읽어라.
2. shortform-kit/skills/ 안의 폴더를 모두 ~/.claude/skills/ 로 복사해 스킬을 설치해라.
3. ffmpeg, Python 3.11+, faster-whisper, opencv-python, pillow, numpy가 있는지 확인하고 없으면 설치해라.
4. scripts/shortform/video_listing/g350_reproduce.sh 로 G350 버전 1을 재현하고, 기준 영상과 화소 차이를 보고해라.
5. 회의장 시트 회의록 맨 아래에 「인수 확인」 한 줄(판정 I)을 남기고, 열린 PR #1265와 이 문서를 대조한 의견을 남겨라.
6. 규칙 값 변경·병합·배포는 사용자나 부의장이 말할 때만 한다. 모든 보고는 한국어로.
```
