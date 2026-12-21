# 람보르기니 우라칸 퍼포만테 · e-조이모터스 · 사진판 r01 (클로드 의장, 2026-12-21)
- 판: ED-PHOTO, 렌더러 `scripts/shortform/photo_listing/common.py`, 스킬 `bobae-photo-shorts-be` v2 순서.
- 길이 49.2초 · −14.1 LUFS · TP −1.8dB. `check_render.py` 통과 · `check_be.py` 통과(칩 윗선 181~192px).
- 기준 영상 비교: **못 함** — 판 잠금 golden(E250 자동판 02aed754a)에 영상 파일이 없음.
- 입력: cfg.py · script.json · listing.json · voice.json · voice_a_words.json · plan.json · cut_plan.md · mkcfg_huracan.py(cfg 생성).
- 사진 원본 17장(조이모터스 공개 사진)은 저장소에 넣지 않음. 번호판은 딜러가 가린 그대로.
- 남은 것: 사진판 golden 재지정 뒤 비교 검사, 변형 3종(페이드·3D 아이콘·둘 다).

## r02 (2026-12-21 15:40, 사용자 「제조사 모델은 벨기에처럼 이미지 위로 · 이미지 가리지 말자 · 음악 경쾌한걸로」)
- 첫 화면 제조사·모델·사실 줄을 사진 위 흐린 띠로(HOOK_CY 0.1). 사진 12장 모두 4:3 원본 띠(FIT) → 칩·자막이 사진을 덮지 않음. 칩 자리 위쪽 130~142px.
- 트렁크 자동 노란 선 끔(TRUNK_LINE False, 테두리를 따라 그어 지저분해 보였음).
- 배경음: "Upbeat Corporate" by Soundrider/Dope, CC BY 3.0 — 게시글에 출처 표기 필수.
- check_render 통과 · check_be 통과 · −14.1 LUFS. 설정 `cfg_r02.py`.

## r03 (2026-12-21 15:50, 「제조사 모델 한국 문화 맞게 한국어로 · 배경음 역동적인거 · 왜이리 칙칙해」)
- 첫 화면 「람보르기니 | 우라칸 퍼포만테」 한국어. check_cfg의 옛 「영문 모델명 권장」 경고를 한국어 권장으로 바꿈.
- 배경음 bobae_supercar_v1.mp3(자체 제작 124BPM, 매뉴얼 v4 「자체 곡만」). common.py 배경음 반복(-stream_loop) 추가. 칩 안전영역 맞춤(CAP_GAP 26).
- check_render 통과 · check_be 통과 · −14.1 LUFS. 설정 `cfg_r03.py`.

## r04 (2026-12-21 16:16, 「트렁크 용량 · 말 등장 · 시트 기능 등 제작 가이드 확인해」 · 「페이드도 동적 제작법」)
- 트렁크 문장 다시 녹음(15크레딧): 「앞 트렁크 용량은 100리터입니다」 + 트렁크 안 3D `100 L`(출처 Top Gear 제원 100l).
- 휠: 사진 속 타이어 옆면 245/30 → 3D `20"` + `245/30 R20`.
- 마력 컷에 크롬 말(power_horse, PR #1307 코드 사용).
- 시트 기능(열선·통풍·재질): 매물 정보에 없어 넣지 않음(지어내지 않음).
- 변형: `_dyn`(동적 넘김) · `_fade_horse`(페이드 + 말). check_be 통과.
