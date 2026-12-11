---
name: bobae-as24-nl-caption-edit
description: 보배드림 매물 숏폼을 오토스카우트24 네덜란드판(bobae_nl) 자막·칩·큰 숫자·딩 효과음으로 편집할 때 — 값은 sag_reel_v1.py EDIT_PRESETS['bobae_nl']과 규칙 파일에서만 읽는다.
---

# 오토스카우트24 네덜란드판 자막 편집 (bobae_nl)

정보를 또박또박 보여 줄 때(사양·가격 중심) 쓰는 판이다. 분위기·속도감은 벨기에판(`bobae-be-skeleton-video-edit` · `bobae-be-rules-lock`), 컷마다 기능 설명은 나세르판(`bobae-feature-cut-shorts`)을 쓴다.

## 값이 있는 곳 (숫자를 기억으로 쓰지 않는다)
| 무엇 | 위치 |
|---|---|
| 판 설정 전체 | `scripts/shortform/sag_reel_v1.py` `EDIT_PRESETS['bobae_nl']` |
| 칩 배치·딩 비율 | `scripts/shortform/as24_edit_rules.json` (`--style bobae_nl`) |
| 공통 화면·소리·금지 | `scripts/shortform/be_locked_rules.json` (`user_locked`는 판과 상관없이 지킨다) |
| 근거 | `docs/shortform/as24-two-editions-v1.md` · `as24-caption-rules-v2.md` 2장 · `as24-sfx-rules-v1.md` · `as24-nl-be-edit-manual-v4.md` |
| 예시 설정 | `scripts/shortform/reels/vantage_edit_nl.py` |

규칙 파일과 문서 숫자가 다르면 규칙 파일·코드가 맞다. `as24-two-editions-v1.md`의 「칩 파랑 #306BD9」는 낡은 값이다(2026-11-10 원본 재현으로 검정 상자 + 노랑으로 바뀜).

## 네덜란드판 모양 (2026-11-10 원본 재현 기준)
- 말 자막: 흰 굵은 글자 + 검정 외곽선, 말하는 어절만 노랑, 톡 등장, 화면 약 60% 높이. 아래 20%는 비운다. 말하는 동안 자막이 비는 순간이 없다.
- 칩(이름표): 검정 평면 상자 + 노랑 글자(#F4F209), 기울기 0, 화면 위쪽. 구절 시작 +0.4초에 뜬다.
- 큰 숫자: 가격·km·마력·연식을 노랑 큰 숫자로, 자막 위에 함께 띄운다(`big_hides_cap=False`).
- 장면 약 2.5초(최소 1.9초). 블록 길이에 맞춰 장면을 줄일 때 칩이 뜨는 구절의 장면을 먼저 남긴다(칩 글자와 화면 부위가 맞게).
- 소리: 딩(`sfx_profile='nl'`), 칩·큰 숫자의 약 40%, 첫 화면 딩 1번, 효과음끼리 1.0초 이상, 목소리보다 −6dB. 배경음은 작게(0.12).
- 첫 2초 차명 제목, 끝 2초 보배드림 로고 커짐.

## 순서
1. 사실 확인: 매물 원장 값만(연식·주행·가격·옵션). 코드네임은 BMW·벤츠·포르쉐만. 「무사고」·할부 금액 금지. 번호판은 가리지 않고 개인 연락처만 가린다.
2. 대본 → ElevenLabs 음성 1회 생성 → 받아쓰기로 낱말 시각(faster-whisper `word_timestamps`, 글자는 대본 글자).
3. 칩 계획: `python3 scripts/shortform/as24_edit_planner.py plan.json --style bobae_nl`
4. 렌더: 차 설정에 `STYLE.update(edit_style='bobae_nl')` 또는 `SAG_EDIT=bobae_nl python3 scripts/shortform/sag_reel_v1.py …`
5. 검사: `python3 scripts/shortform/check_be.py 영상.mp4` · `python3 scripts/shortform/edit_gate.py post 영상.mp4 --plates`. 같은 시각 화면을 뽑아 원본 네덜란드 영상과 나란히 눈으로 본다.

## 알려진 공백 (2026-12-08)
- `sag_reel_v1.py`는 아직 `.plan.json`을 남기지 않아 `check_be.py`의 칩 검사 일부가 안 돈다(README 10장 2번, ROADMAP 1-3·1-8).
- 네덜란드판 칩 색(검정 상자 + 노랑)은 원본 재현 값이다. 보배드림 기본 색으로 확정할지는 사용자 결정이 남아 있다.
- 시작 질문(「브랜드 맞혀 봐」)·댓글 유도 끝 문구는 관찰만 했고 코드에 없다.

## 금지
원본 영상·음악·목소리를 재게시 · 캡컷 등 다른 앱 효과음 · 차 보정·배경 바꾸기 · 규칙 값을 사용자 말 없이 바꾸기.
