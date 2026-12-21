---
name: bobae-shortform-selfcheck
description: 보배드림 매물 숏폼(사진판·영상판) 완성 영상을 출고·보고 전에, 또는 예전에 만든 영상을 다시 볼 때 지금 규칙 기준으로 자가 검수한다.
---

> 폐기(2026-12-21) → 정본: `shortform-kit/skills/bobae-shortform-video-selfcheck/SKILL.md`. 이 문서는 쓰지 않는다.


# 숏폼 자가 검수

만든 까닭(2026-12-21): 11-17에 만든 조이모터스 사진 쇼츠를 다시 보니 그 뒤 바뀐 규칙(노랑 값, 칩 기울기 0, 「무사고」 금지)을 모두 어기고 있었다. 만든 날의 규칙이 아니라 **지금 규칙**으로 본다. 값은 이 문서에 적지 않고 규칙 파일에서 읽는다.

## 0. 영상 가져오기
- 저장소 `public/shortform-samples/` 에 있으면 그것을 쓴다.
- 구글 드라이브 파일은 커넥터가 10MB 넘으면 못 받는다. Claude in Chrome으로 `https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t` 를 열어 사용자 PC 내려받기 폴더에 받고, 그 폴더를 읽기 전용으로 연결 → device_stage_files 로 가져온다. 이름이 `.tmp` 여도 크기가 드라이브와 같으면 mp4다(ffprobe로 확인).
- `.mp4.part00` 처럼 나뉜 파일은 조각을 모두 모은 뒤에 본다.

## 1. 기계 검사
1. 규격 `ffprobe`: 1080×1920 · 30fps · h264 + aac.
2. 길이: 판별 기준(사진판 `docs/shortform/listing-reel-pipeline-agents.md`, 영상판 `edition_lock.json` golden ±10%).
3. `check_be.py 영상.mp4`: 음량. `.plan.json` 이 없으면 「칩·효과음 검사 못 함」으로 적고 통과로 세지 않는다.
4. `edit_gate.py post 영상.mp4` (계획 파일이 있을 때).
5. 실제 최대치 `ebur128=peak=true` 가 `be_locked_rules.json` audio 상한 안.
6. 칩 색·기울기 실측: 칩 장면을 뽑아 노랑 화소(R>200·G>190·B<90) 중앙값과 윗변 기울기를 잰다. `be_locked_rules.json` `color.yellow` · `chip.tilt_ccw_deg` 와 대조. 「금지 옛 값」에 가까우면 실패.

## 2. 눈 검사
- 2초마다 한 장 모은 판(`fps=1/2,scale=216:384,tile=8x3`)과 마지막 0.5초 장면을 **모두** 연다.
- 첫 화면(제조사 판·모델명·등록월·주행) · 말하는 부위 = 보이는 부위 · 칩이 부위를 가리지 않음 · 자막 칠 없음 · 노랑 한 종류 · 떠다니는 이모지 스티커 없음 · 끝 화면.
- 번호판: 우리가 가리지 않는다. 가림 상자가 보이면 원본 사진에 원래 있던 것인지 확인.

## 3. 사실 검사
- 화면 글자·칩·자막의 숫자와 낱말을 매물 정보와 하나씩 대조(`fact_check.py`, `video_listing/job_fact_check.py`).
- 「무사고·완벽·문제없음」 금지(`photo_listing/card_routine_rules.json` never). 할부·월납·지어낸 숫자·차량번호·개인 전화번호 금지. 코드네임은 BMW·벤츠·포르쉐만.
- 매물 원본을 못 찾으면 「확인 못 함」. 확인한 것처럼 쓰지 않는다.

## 4. 판정
- 표: 항목 / 규칙(파일·값) / 실측 / 판정(통과 · 실패 · 확인 못 함).
- 하나라도 실패면 출고 불가. 만든 뒤 바뀐 규칙 때문이면 「옛 규칙 영상」으로 따로 적고, 다시 만들지는 사용자에게 묻는다.
- 모은 판 그림은 영문 파일명으로 사용자에게 보낸다.

## 지킬 것
- 영상·사진 원본은 고치지 않는다. 검수만 한다.
- 다시 만들기·업로드·배포는 사용자가 말할 때만.
- 쉬운 한국어, 끝줄 「저장소 / 브랜치 / 커밋 / 상태」.
