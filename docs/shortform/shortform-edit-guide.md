# 보배드림 매물 숏폼 편집 가이드 (정본 v1, 2026-12-21)

이 문서 하나가 사람이 읽는 편집 설명의 정본이다. 숫자·색·기법 값은 여기 적지 않고 아래 규칙 파일만 가리킨다. 값이 다르면 파일이 맞다.

**구조 한 줄:** 보배드림 숏폼 = **벨기에(AS24 BE) 뼈대** 위에 **나세르식 옵션 편집**을 얹은 것. 장면마다 「뼈대」인지 「나세르 추가」인지 이름표로 구분한다.

| 층 | 무엇 | 이름표 | 정본 파일 |
|---|---|---|---|
| 1층 뼈대 | 벨기에 원본에서 가져온 구성·자막·칩·소리·끝 | `BE-` | `scripts/shortform/be_locked_rules.json` |
| 2층 추가 | 나세르식: 부위 위 칩·화살표, 시트 아이콘, 3D 숫자, T01~T08 | `NS-` | `video_listing/feature_edit_rules.json` · `photo_listing/option_visual_rules.json` · `photo_listing/part_zoom_rules.json` |
| 독립 컷 | 차량 정보·성능점검·가격 카드 | `CARD-` | `photo_listing/card_routine_rules.json` |
| 판 | 영상판(ED-SIMPLE)·사진판(ED-PHOTO), 렌더러, 기준 영상, 검사 | — | `scripts/shortform/edition_lock.json` |
| 대사 | 사실 표·문체·숫자 읽기·금지 | — | 스킬 `bobae-shortform-script-writing` |

판(영상판·사진판)은 재료만 다르다. 두 판 모두 1층 뼈대는 같고, 2층은 그 판에서 쓸 수 있는 기법만 쓴다.

---

## 1층 벨기에 뼈대 (BE-)

근거: AS24 벨기에 97편 통계(`docs/shortform/as24-stats-v1.json`), 2026-12-21 원본 10편 재측정(아래 표).

| ID | 뼈대 | 벨기에 원본 | 우리 값(정본) |
|---|---|---|---|
| BE-1 구성 | 훅 → 차 소개 → 기능·옵션 → (가격) → 마무리 | 구성 1·2위가 이 흐름, 가격은 영상 64% 지점쯤 | 대사 스킬의 순서 |
| BE-2 첫 화면 | 차 이름이 큰 글자로, 노랑은 한 낱말 | `AUDI TT RS`·`VOLKSWAGEN T-ROC` 큰 흰/노랑 글자 | `chip.title_*` (첫 컷 브랜드 판만 판 자체 기울기) |
| BE-3 말 자막 | 흰 글자, 말하는 낱말만 노랑, 바로 바뀜 | 10편 모두 같음 | `caption` · `color.yellow` |
| BE-4 칩 | 짧은 낱말·숫자를 노랑으로 띄움, 기울기 없음 | 재측정 기울기 중간값 0°(10편) | `chip` (`tilt_ccw_deg: 0`, `align: center`) |
| BE-5 큰 숫자 | 가격·km·연식·마력을 크게 | `€33.490`, `72.000KM`, `2022`, `150 PK` | `chip` 숫자 칩, 떠 있는 동안 자막 숨김 |
| BE-6 컷 | 컷 약 2초, 한 컷 한 내용 | 컷 길이 중간값 2.1초 | `edition_lock.json` 판별 값 |
| BE-7 소리 | 배경음 + 효과음 적게 | 효과음 분당 중간값 0 | `sfx` · `audio`(−14 LUFS) |
| BE-8 끝 | 판매점 안내 → 로고가 커짐 | 끝에 AutoScout24 로고 | `end` (보배드림 로고 또는 딜러 명함, 효과음 없음) |

**재측정에서 확인한 것 (2026-12-21, 원본 10편, 초당 2장):**
- 노랑 칩 기울기는 10편 모두 중간값 0°다. 옛 문서의 「반시계 2.7°」·「1~4°」는 쓰지 않는다.
- 칩·큰 숫자 높이(화면 세로 %)는 영상 형식마다 다르다: 인터뷰형 51~58%, 차 소개형 32~70%. 벨기에에 고정 자리는 없다. 우리는 「위쪽 한 줄 고정 자리」로 정했다(`chip.y_top_px` · `y_top_px_feature_video`, 사용자 확정).
- 측정 한계: 노란 자막 낱말도 함께 잡혀 위치 분포는 참고값이다. 기울기는 칩 모양만 걸러서 본 값이다.

**옛 값 폐기:** 매뉴얼 v4 §6의 파랑 칩(`#306BD9`)·2.7° 기울기, 자막 노랑 `#EEEF05`·`#F7EC38`, 높이 67% — 모두 쓰지 않는다.

---

## 2층 나세르식 추가 (NS-)

벨기에 원본에는 없거나 적은 것. 「구체적인 부위를 보여 주며 설명한다」를 더한 층이다. 넣을 때는 장면 기록(plan.json)에 `NS-` 이름표를 남긴다.

| ID | 추가 | 언제 | 정본 | 판 |
|---|---|---|---|---|
| NS-1 부위 칩 | 칩 글자 = 말한 부위 낱말, 그 부위가 보이는 컷에서만, 낱말 0.06초 전 | 옵션·장치를 말할 때 | `chip.text_is_spoken_word` · 매뉴얼 v4 §10 | 둘 다 |
| NS-2 화살표 이름표 | 부위 이름 낱말이면 화살표가 부위를 따라감. 못 따라가면 위쪽 띠 + `no_track_reason` | 부위가 화면 일부일 때 | `feature_edit_rules.json` | 영상판 우선, 사진판은 OWLv2 앵커 |
| NS-3 시트 묶음 | 재질 글자 + 열선·통풍·마사지·메모리 3D 아이콘, 그 컷 대사에 낱말 필수 | 시트 컷 | `option_visual_rules.json` `layout.seat_bundle` | 둘 다 |
| NS-4 휠·숫자 3D | 휠 인치, 트렁크 L 등 숫자를 부위 위에 3D로 | 숫자를 말할 때 | `option_visual_rules.json` `numbers_on_screen` | 둘 다 |
| NS-5 부위 당기기 | 말하는 부위로 확대 이동 | 정사진 방지 | `part_zoom_rules.json` | 사진판 |
| NS-6 편집 기법 | T01 2분할 · T02 ✓ 목록 · T03 점프컷 · T04 카운트업 · T05 스포트라이트 · T06 돋보기 · T07 마력 흔들림 · T08 당기기 | 조건표대로 | `feature_edit_rules.json` | 영상판 |
| NS-7 장치 설명 | 화면에 나온 장치의 원리를 한 문장 | 대사 | 대사 스킬 | 둘 다 |

**NS 쓰지 않는 것:** 떠다니는 이모지 스티커, 노랑 외 강조색, 칩 기울이기, 자막 칠.

---

## 독립 카드 컷 (CARD-)
차량 정보·성능점검·보험이력·가격 카드. 말하기 순서·넘김·효과음은 `card_routine_rules.json`과 스킬 `bobae-shortform-cards`.
- 보험이력·사고는 조회 결과 파일이 있을 때만 카드에 넣는다.
- 카드 첫 칸 라벨·연식 표기(`24년09월`)는 같은 판 안에서 한 가지.

---

## 출고 전 검사 (순서)
1. 판 잠금 checks (`edition_lock.json`) — 사진판: `check_cfg` · `fact_check` · `check_render`, 영상판: `edit_gate post --plates`.
2. `check_be.py <영상>` — 1층 값.
3. 2층 검수 — 스킬 `bobae-be-option-caption-review` (칩마다 부위·시각·화살표·사실).
4. 자가 검수 — 스킬 `bobae-shortform-video-selfcheck` (입력 보관·그 판 기준 영상과 비교).

---

## 이 문서로 대체되는 것 (폐기 표시 대상)
`as24-nl-be-edit-manual-v4.md` §6 · `as24-edit-skeleton-v3.md` · `as24-caption-rules-v2.md` · `photo-listing-playbook-v1.md` 3장 · `listing-reel-pipeline-agents.md`의 칩 색·기울기 줄. 각 문서 맨 위에 「정본: shortform-edit-guide.md」 한 줄을 단다(개발 4). 근거·조사 기록으로는 남긴다.

## 바꾸는 법
- 값: 규칙 파일만 고친다(사용자 확정이 있을 때). 이 문서는 고치지 않아도 된다.
- 새 기법: 2층 표에 `NS-` 한 줄 + 정본 파일 위치. 1층에는 벨기에 원본 근거가 있을 때만 더한다.
