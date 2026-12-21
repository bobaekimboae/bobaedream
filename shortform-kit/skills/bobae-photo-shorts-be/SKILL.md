---
name: "bobae-photo-shorts-be"
description: "보배드림 사진 매물(서울오토갤러리·조이모터스 등)을 사진판 ED-PHOTO 세로 숏폼으로 만들 때 — 매물 준비·대본·음성·cfg·렌더·입력 보관·검수 넘김까지 정본 순서."
---

# 사진 매물 → 사진판(ED-PHOTO) 숏폼 제작 (v2, 2026-12-21)

정본 원칙(bobae-single-source-guide): 숫자·색·기법 값은 이 문서에 적지 않는다. 아래 파일이 유일한 기준이고, 이 스킬은 순서와 금지만 말한다. 값이 다르면 파일이 맞다.

| 무엇 | 정본 |
|---|---|
| 판·렌더러·필수 기법·검사 목록·기준 영상(E250 자동판 02aed754a) | `scripts/shortform/edition_lock.json` → `editions.ED-PHOTO` |
| 색·칩·자막·딜러 칩·효과음·음량 | `scripts/shortform/be_locked_rules.json` |
| 옵션 그림(시트 묶음·휠 인치·화면 숫자) | `scripts/shortform/photo_listing/option_visual_rules.json` |
| 부위 당기기 | `scripts/shortform/photo_listing/part_zoom_rules.json` |
| 성능지·가격 카드 컷 | `scripts/shortform/photo_listing/card_routine_rules.json` (+ `bobae-shortform-cards`) |
| 목소리 기본값 | `edition_lock.json` voice (기본값일 뿐, 바꾸면 영상마다 기록) |

옛 판: `bobae-photo-listing-shorts`(v1.2)는 비교용. 이 스킬 v1.3의 숫자 메모(옛 딜러 칩 색·기울기, 옛 길이)는 폐기 — 규칙 파일 값으로 대체.

## 편집 구조 — 벨기에식 뼈대 + 나세르식 추가 (2026-12-21 팀장 1 확정)
| 갈래 | 무엇 | 정본 |
|---|---|---|
| BE 뼈대 | 첫 화면 브랜드 판 + 흰 모델명 + 사실 한 줄 · 노랑 붓칠 칩(위쪽 고정 자리) · 말 자막(말하는 낱말만 노랑) · 켄번스 · 동적 넘김 · 배경음·딩 · 음량 · 끝 로고 | `be_locked_rules.json`, 매뉴얼 `docs/shortform/as24-nl-be-edit-manual-v4.md` §1~§5 |
| 나세르식 추가 | 부위를 가리키는 화살표 칩 · 부위 옆 3D 숫자 · 색·재질 흰 알약 · 시트 묶음 · 부위 당기기 · 부위 스티커 · 성능지·가격 카드 | `option_visual_rules.json` · `part_zoom_rules.json` · `card_routine_rules.json` · 매뉴얼 §10~§11 |
| 우리 결정 | 칩 기울기 0°(첫 컷 브랜드 판만 예외) · 노랑 한 색 · 무사고 금지 · 길이 = ED-PHOTO 기준 영상 길이 ±10%(2026-12-21 부의장, 팀장 1 위임) | `be_locked_rules.json` · `edition_lock.json` |
- 보고·검수에서 이 셋을 섞어 「벨기에식」이라고 부르지 않는다. 옵션 자막·칩 위치 검수는 `bobae-be-option-caption-review`.

## 순서 (코드 `scripts/shortform/photo_listing/`)
1. **차 폴더**: `work/<딜러>_<차코드>/`(영문). 원본은 저장소 밖, 결과만 커밋.
2. **매물 준비**
   - 서울오토갤러리: `sag_prep.py <매물상세.html> <성능기록부.html|-> <사진폴더 K01..K20> <차폴더>` → `listing.json`(켜진 옵션만) · `cards.json`(체크된 값만) · `src2/pNN.jpg` · `photos.json`.
   - 그 밖의 딜러(조이모터스 등): 사진을 `src/`에 받고 `src2/p01..`로 번호(1번 = 정면/대표). 부위 이름표는 `scripts/shortform/auto/photo_tagger.py`(SigLIP 2)로 초안 → 사람이 확인. listing.json은 같은 형식으로 손으로 쓴다.
   - 차량번호·제시번호·차대번호·성능번호·딜러 개인 연락처는 넣지 않는다.
3. **대본·카드**: `sag_auto.py prep <차폴더> <성능기록부.html>` → `script.json` · `script.txt` · 카드 그림.
   - 문장 근거는 listing.json · cards.json과 `FACT_SOURCES`(사진 번호·조회 결과 파일·제조사 공식 제원)뿐. 보험이력·사고·소유자 수는 조회 결과 파일이 차 폴더에 있을 때만. 「무사고」·할부·월납 금액 금지.
   - 흐름: 훅(제조사·모델) → 차량 정보 카드 → 엔진·마력 → 옵션 → 실내·트렁크 → 성능지/가격 카드(있을 때) → 딜러 → 마지막 안내. 앱 안내를 빼라는 지시가 있으면 딜러 문의로 끝내고 끝 화면은 로고만.
   - 표기 통일: 연식 `24년09월`(연형 다르면 `23년08월(22년형)`), 카드 라벨은 같은 판 안에서 한 가지, 주행거리 숫자 형식 하나, 코드네임은 BMW·벤츠·포르쉐만.
   - 숫자·영문은 대본(TTS)엔 소리 나는 대로, 화면 자막은 원래 표기.
4. **음성(크레딧, 1회)**: `script.txt`를 판 잠금 voice 기본값으로 한 번 생성 → `voice_a.mp3`. 쓴 voice_id·모델·속도·태그를 `voice.json`에 적는다. 속도를 바꾸면 `voice.wav`를 지운다. 한 문장만 고칠 때는 `revoice_splice.py`.
5. **낱말 시각**: `tr.py <차폴더>` → `voice_a_words.json`.
6. **cfg**: `sag_auto.py cfg <차폴더>` → `cfg.py`(자동). 자동이 막히면 `mkcfg.py` 손 cfg — `HOOK`·`FIT`·`WHOOSH_AT`·`MARKS`·`EXTRA_CHIPS`·`CUTS`(사진번호, 부위, 첫 어절, 자막어절, 칩, 넘김, 켄번스). 옵션 그림은 `AUTO_VISUALS`·`LISTING_OPTIONS`(매물 정보 값만). 칩 아이콘(`MARKS`)은 뜻이 맞는 것만.
7. **미리보기**: `common.py <차폴더> --plan` → plan.json, `still.py <차폴더> 시각…` 정지컷으로 칩·자막 겹침·차 잘림 확인.
8. **렌더 전 검사**: `check_cfg.py <차폴더>`(fact_check 포함) · `check_be.py --code`.
9. **렌더**: `common.py <차폴더>` → 1080×1920·30fps 영상 + `영상.mp4.plan.json`. 판 잠금 forbidden(칩 기울이기·떠다니는 스티커·자막 칠·노랑 외 강조) 지킴.
   - 변형: 기본(동적 넘김) · `BBM_FADE=1`(페이드) · `BBM_ICON3D=1`(칩 옆 3D 아이콘) · 둘 다. 넷을 비교용으로 함께 만든다.
   - 성능지·가격 카드 컷: `report_cut.py <차폴더>`, 대본·넘김·효과음은 `bobae-shortform-cards`.
10. **렌더 후 검사**: `check_render.py <차폴더> <영상>` · `check_be.py <영상>` · `edit_gate.py post <영상> --plates`.
11. **입력 보관(필수)**: 결과 폴더에 `cfg.py · script.json · listing.json · cards.json · voice_a_words.json · voice.json · plan.json`을 함께 커밋. `voice.wav`·사진 원본은 드라이브 `숏폼샘플/결과/<차코드>/`에 두고 경로를 README에. 없으면 검수에서 「재검증 불가」로 실패한다.
12. **검수 넘김**: `bobae-shortform-video-selfcheck`(옛 이름 `bobae-shortform-selfcheck`는 폐기). 기준 비교는 ED-PHOTO golden만(영상판 G350과 비교하지 않음). 🔴가 있으면 전달하지 않는다.

## 화면 틀 · 첫 화면 · 음악 (2026-12-21 팀장 1 지시, 우라칸 퍼포만테 r01→r03에서 확인)
- **사진은 가리지 않는다**: 가로 4:3 매물 사진은 모두 `FIT`에 넣어 원본 비율 띠로 보인다(세로 꽉 채움 금지). 위·아래는 같은 사진 흐림. 칩은 사진 위 띠, 말 자막은 사진 아래. 기준: 911 GTS·우라칸 STO 사진판. 값 예시는 `public/shortform-samples/joy-huracan-r01/cfg_r03.py`(`FIT`·`CHIP_Y`·`HOOK_CY`) — 규칙 파일에 사진판 칩 높이 칸이 생기면 그 값을 따른다.
- **첫 화면 제목은 사진 위 띠**: `HOOK_CY`로 올리고, 사진 위로 겹치지 않게 정지컷으로 확인.
- **제조사·모델은 한국어**: `HOOK = ('람보르기니', '우라칸 퍼포만테', '2018 · 6,400km · 가솔린')`. 숫자·코드(911, G63)는 그대로. (옛 「모델은 영문」 폐지, check_cfg 경고도 바뀜)
- **배경음은 역동적으로**: 슈퍼카·스포츠카는 자체 제작 `BGM = 'bobae_supercar_v1.mp3'`(124BPM). 차분한 회사풍 곡은 쓰지 않는다. CC BY 곡이면 게시글에 출처.
- **자막·칩 벨기에식 정리**(2026-12-21 「다시 벨기에 봐서 자막 칩 정리해봐」, BE 원본 be01~be09 대조): 말 자막은 한 덩어리 2낱말(남는 3낱말은 3), 한 줄. 한 컷 강조는 하나 — 칩이 있는 컷에 같은 문장의 큰 숫자를 또 띄우지 않고, 첫 화면에 있는 값(연식)도 다시 띄우지 않는다(`NUM_SKIP_PHOTOS`). 트렁크 리터·휠 인치처럼 칩과 다른 정보만 숫자로.
- **움직이는 페이드**: 페이드판은 `FADE_STYLE = 'dynamic'` — 기본 ② 줌 페이드, `FADE_GLOW_CUTS`(인트로→본편·가격 컷)는 ④ 빛 번짐(스킬 `bobae-dynamic-fade`).
- **말 등장**: 마력 컷은 렌더 뒤 `power_horse.py`(스킬 `bobae-power-horse`). 기본·페이드 둘 다.
- **글꼴**: 영상 글자는 모두 Pretendard(`sag_reel_v1.py` fonts). 샘플 페이지도 Pretendard 웹폰트를 먼저.
- **트렁크 자동 선**: 테두리를 따라 지저분하게 그어지면 `TRUNK_LINE = False`.
- **렌더는 한 번에 하나만**: 같은 차 폴더로 `common.py`를 두 개 돌리면 영상이 깨진다(r01에서 7초로 깨짐).
- **박자 맞춤 준비**: `beat_this`가 torchaudio를 찾으면 `PYTHONPATH=scripts/shortform/lib/torchaudio_shim` + `pip install librosa`.

## 지킬 것
- 사진은 고치지 않는다(자르기·이동·확대·흐린 채움만). AI 이미지→영상·배경 제거 금지. 번호판은 가리지 않고 개인 연락처만 가린다.
- 음악·효과음은 자체 자산 또는 출처 기록된 자유 이용 음원(저장소 bobae-music MCP·earshot). CC BY는 영상 설명에 저작자 표시.
- 크레딧 생성은 반복 호출하지 않는다. 파일 이름은 영문(`bobae_be_<딜러>_<차>.mp4`).
- 커밋은 브랜치 → PR, 병합·배포는 사용자 「배포해」 뒤. 의견·변경은 노션 의견 DB·회의록.

바뀐 점: 2026-12-21 의장 — 화면 틀·한국어 제목·역동적 배경음·렌더 하나만 추가(우라칸 r03). 2026-12-21 부의장 — 계정 v2를 저장소 정본으로 올림, 편집 구조(BE 뼈대·나세르식 추가·우리 결정) 표 추가, 길이 결정 반영.
