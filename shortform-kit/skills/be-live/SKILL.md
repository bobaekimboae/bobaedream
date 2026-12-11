---
name: be-live
description: 벨기에 실촬영 편집과 잠금 검사
---
# 벨기에 실촬영 편집과 잠금 검사

원장과 원본 컷을 대조하고 scripts/shortform/edit_gate.py의 사전 검사를 실행한다. 최종 발화에 자막과 칩을 맞추고 조작 또는 등장에 맞춰 허가된 효과음을 배치한다. 가림과 컷 전환에서 칩을 끝낸다. 출력에서 음성 누락, 동기, 안전영역을 확인하고 사후 검사와 check_be.py 결과를 남긴다. 실패하면 출고를 멈춘다.

원본은 보존하고 별도 출력한다. 매물 근거가 있는 사실만 자막에 쓰고 차량번호와 개인 연락처는 제외한다.
벨기에 규칙 값은 scripts/shortform/be_locked_rules.json에서만 읽는다. 누락 시 중단한다.
검사 미실행은 통과로 기록하지 않는다. 외부 게시·유료 생성은 별도 승인 범위를 확인한다.

이전 자료는 이력 확인용이다. 과거 수치와 명령을 그대로 적용하지 않는다.
[bobae-be-skeleton-video-edit](references/bobae-be-skeleton-video-edit.md) [bobae-be-rules-lock](references/bobae-be-rules-lock.md) [as24-style-chip-edit](references/as24-style-chip-edit.md) [as24-style-sfx](references/as24-style-sfx.md)
