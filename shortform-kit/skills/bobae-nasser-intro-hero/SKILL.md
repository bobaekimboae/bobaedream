---
name: "bobae-nasser-intro-hero"
description: "보배드림 사진 매물 숏폼 첫 컷에 나세르식 인트로(플래시 몽타주 → 차만 또렷한 정면 히어로 → 차 뒤 3D 모델명 → 노랑 붓칠 제목)를 만들 때 사용."
---

# 나세르식 인트로 — 사진 매물 히어로 컷 (v3, 2026-12-21)

만든 사람: 부의장(클로드 마스터 2). 처음 구현 2026-11-24(세션 01SxHL, 커밋 ef3dbe497·ba478f5f0), v2는 e-조이모터스 5대 실제 제작으로 검증.
정본 원칙: 위치·크기·시간 값은 코드(`nasser_intro.py`)와 규칙 파일(`scripts/shortform/be_locked_rules.json`)에만 있다. 이 문서는 순서와 금지만 적는다.

| 무엇 | 정본 |
|---|---|
| 합성(몽타주·히어로·제목·빛) | `scripts/shortform/video_listing/nasser_intro/nasser_intro.py` |
| 3D 모델명 프레임 | `video_listing/nasser_intro/bl_hero_text.py` |
| 차 흰 윤곽 | `nasser_intro.py` `outline()` — 히어로 0.1초부터 0.3초 동안 차 바깥 흰 테두리가 떠서 끝까지 남고 줌을 따라감 |
| 실루엣 빛 | `video_listing/roma_rave/partfx.py` `rim()` |
| 칩 색·글꼴·음량 | `scripts/shortform/be_locked_rules.json` |
| 사진판 본편(인트로를 첫 컷 바탕으로 씀) | `bobae-photo-shorts-be` 스킬, `photo_listing/common.py`의 `INTRO_CLIP` |

## 준비 (처음 한 번)
- `pip install --break-system-packages rembg onnxruntime opencv-contrib-python-headless skia-python bpy`
- 본편까지 만들 때 추가: `faster-whisper`, `torch`(CPU) `transformers`(부위 찾기), `rapidocr`(계기판 숫자).
- 하나라도 없으면 렌더 중간에 멈춘다. 시작 전에 `python3 -c "import rembg,cv2,skia,bpy;cv2.ximgproc"`로 확인한다.

## 순서
1. 폴더: `<NAS_ROOT>/<키>/src/p01.webp…`(영문 키·번호). 히어로 = 차 전체가 보이는 정면·3/4, 몽타주 = 다른 각도·디테일 3장.
2. 차 정보: `<NAS_ROOT>/cars.json`에 한 줄. 코드를 고치지 않는다.
   `"<키>": ["브랜드", "모델명", "사실 줄", "p01", ["p03","p02","p05"], "hero_<키>", [R,G,B]]`
   - 사실 줄 = 차란차 표기: `22년11월 · 가솔린 · 992 · 5,300km`(「등록」·「2022년 9월」 금지 — check_cfg가 막는다). 연형이 다르면 `23년08월(22년형)`.
   - 매물 정보·사진에 있는 값만. 「무사고」·지어낸 수치 금지. 코드네임은 BMW·벤츠·포르쉐만.
   - 후광 색은 브랜드 분위기 색.
3. 3D 글자(한 대 약 3분): `python3 bl_hero_text.py "<영문 모델명>" <NAS_ROOT>/bl/hero_<키> 18 16 <옆면 r,g,b>`
4. 히어로 길이: 본편 음성을 먼저 만들고 받아쓰기 한 뒤 `NAS_HERO_T = 둘째 문장 시작 초 − 0.9`(몽타주 길이).
5. 실행: `NAS_ROOT=<폴더>/ NAS_HERO_T=<초> NAS_OUT_V=<차폴더>/intro.mp4 python3 nasser_intro.py <키>` → 소리 없는 영상. 본편 cfg에 `INTRO_CLIP = 'intro.mp4'`, `INTRO_HERO_AT = 0.9`, `HOOK`은 cars.json 사실 줄과 같게.
   - 한 번에 한 대씩 돌린다(임시 파일 `/tmp/ni_v.mp4`를 같이 쓴다).
6. 확인: 0.5·1.5·3.0·4.5초 정지 화면 — 히어로 배경이 어둡게(밤하늘·후광) 나오는지, 차 흰 윤곽이 있는지, 배경 찌꺼기, 3D 글자가 차 뒤에 숨는지, 제목 한 줄.

## 본편과 이을 때 자주 걸리는 것
- 마지막 안내 문장도 합니다체(「확인하실 수 있습니다」). 「확인하세요」는 check_cfg가 막는다. 고칠 때는 문장 하나만 `revoice_splice.py`로.
- 칩 아이콘(MARKS) 이모지는 `photo_listing/fluent3d/`에 PNG가 있어야 한다. 없으면 렌더가 멈춘다 → microsoft/fluentui-emoji `assets/<이름>/3D/<이름>_3d.png`를 받아 넣는다.
- 받아쓰기가 영문 낱말을 다르게 적으면(「-JOY」) 자막 빠짐으로 걸린다. 받아쓰기 글자만 대본 글자로 바꾼다(시각은 그대로).

## 바로 기록 (생략 금지)
- 파일 이름: `제조사 모델 - 상사 - 나세르 인트로 사진판 - 부의장.mp4`. `temp_` 이름 금지.
- 샘플 시트 「샘플 영상」 탭에 한 줄(작업자·날짜·커밋·입력 위치), 드라이브 「샘플 영상」 폴더에 올림.
- cars.json·script.json·cfg.py·voice.json·받아쓰기는 `public/shortform-samples/<묶음>/<키>/`에 커밋한다.

## 지킬 것
- 사진 픽셀은 고치지 않는다(배경 바꾸기·번호판 가리기·보정 없음). 흐린 채움·확대·이동만.
- 크레딧 드는 음성은 한 번만. 병합·배포는 사용자 승인 뒤에만.

바뀐 점: 2026-12-21 부의장 — 제3자 크로스체크 반영(cars.json 분리, 설치 목록, 프레임 수 18·venv 불필요, 사실 줄 표기, HERO_T 계산식, 동시 실행 금지, 본편 연결 시 걸림 3가지), 숫자 값은 코드로 넘김.

바뀐 점: 2026-12-21 v3 — 배경 「어둡게·밤하늘·후광」 줄이 주석에 묻혀 빠져 있던 것 복구, 차 흰 윤곽 `outline()` 추가(커밋 6eae4dedd, 사용자 「인트로 지난번처럼 멋지게」). 배경이 밝게 나오면 이 줄부터 본다.
