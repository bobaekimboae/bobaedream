---
name: as24-nl
description: 네덜란드 실촬영 편집 형식 선택
---
# 네덜란드 실촬영 편집 형식 선택

scripts/shortform/as24_edit_rules.json의 styles.nl을 읽고 docs/shortform/as24-nl-be-edit-manual-v4.md와 대조한다. 입력에 맞는 형식과 선택 근거를 기록한다. NL 자막·효과음·전환을 최종 음성과 대조한다. 규칙 누락 시 다른 국가 값으로 대체하지 않는다.

원본은 보존하고 별도 출력한다. 매물 근거가 있는 사실만 자막에 쓰고 차량번호와 개인 연락처는 제외한다.
벨기에 규칙 값은 scripts/shortform/be_locked_rules.json에서만 읽는다. 누락 시 중단한다.
검사 미실행은 통과로 기록하지 않는다. 외부 게시·유료 생성은 별도 승인 범위를 확인한다.

이전 자료는 이력 확인용이다. 과거 수치와 명령을 그대로 적용하지 않는다.
