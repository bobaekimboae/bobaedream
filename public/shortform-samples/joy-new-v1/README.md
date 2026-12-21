# e-조이모터스 신규 5대 사진판 숏폼 (2026-12-21, 부의장)

나세르식 인트로(cars.json) + 벨기에식 사진판(common.py). 사실 출처: 조이모터스 공개 매물 상세(조이모터스.com) + 매물 사진 + 제조사 공식 제원. 「무사고」·할부·월납·보험이력·소유자 수는 넣지 않음.

| 키 | 차 | 길이 | check_cfg · check_be · check_render | 드라이브(720p) |
|---|---|---|---|---|
| f296 | 페라리 296 GTB | 49.6초 | 통과 | 1ktK7CnnLxGWl3MvPd2PzSGQtwBgsTu_h |
| p992ts | 포르쉐 911 터보 S 50주년 | 47.6초 | 통과 | 1pQz2Q6B1FImhgE4RKXQPmF7T_df5OllA |
| gt3 | 포르쉐 911 GT3 바이작 | 47.5초 | 통과 | 1Rn9NOuF82thTX3MvtGs3xGZRdK1ata5M |
| rrcul | 롤스로이스 컬리넌 블랙 배지 | 43.7초 | 통과 | 1tkruQ6HG0BymVoQhYxzZWEdWEZFa5-vm |
| x6m50i | BMW X6 M50i | 47.9초 | 통과 | 1PVDYh6INg-WDk0VfZyMI2OL4uaWQ3P0P |

- edit_gate.py post는 5대 모두 「주행거리 칩이 있는데 큰 숫자 기록(bigs) 없음」 1건 — 영상판 전용 계기판 검사가 사진판 렌더러(bigs 미기록)에 걸리는 것. 렌더러·게이트 쪽 정리 과제.
- 음성: ElevenLabs Taehyung eleven_v3 1회 + 마지막 문장(합니다체) 1회 공통 생성 후 revoice_splice.py로 교체.
- 다시 만들기: 사진(조이모터스 저장소 vehicle-images, 매물별 18장)을 `<키>/src/pNN.webp`·`src2/pNN.png`로 → bl_hero_text.py → nasser_intro.py(NAS_HERO_T=둘째 문장 시작−0.9) → dealer_cfg.py → common.py.
