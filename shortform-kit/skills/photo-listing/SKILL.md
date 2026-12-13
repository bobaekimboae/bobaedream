---
name: photo-listing
description: 사진 매물 숏폼 제작
---
# 사진 매물 숏폼 제작

docs/shortform/photo-listing-playbook-v1.md와 scripts/shortform/photo_listing/을 확인한다. 사진별 부위와 원장 근거를 연결하고 중복 컷을 제거한다. 정지 사진으로 작동을 단정하지 않는다. 최종 음성 기준으로 자막을 맞추고 확대는 part-visuals로 검수한다. 사진 순서표와 누락 장면을 제출한다.

원본은 보존하고 별도 출력한다. 매물 근거가 있는 사실만 자막에 쓰고 차량번호와 개인 연락처는 제외한다.
벨기에 규칙 값은 scripts/shortform/be_locked_rules.json에서만 읽는다. 누락 시 중단한다.
검사 미실행은 통과로 기록하지 않는다. 외부 게시·유료 생성은 별도 승인 범위를 확인한다.

이전 자료는 이력 확인용이다. 과거 수치와 명령을 그대로 적용하지 않는다.
[bobae-photo-shorts-be](references/bobae-photo-shorts-be.md) [bobae-photo-listing-shorts](references/bobae-photo-listing-shorts.md)
