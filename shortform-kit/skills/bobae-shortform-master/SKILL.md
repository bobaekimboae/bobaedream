---
name: bobae-shortform-master
description: 매물 숏폼 제작 경로 선택
---
# 매물 숏폼 제작 경로 선택

docs/shortform/listing-reel-pipeline-agents.md의 순서와 검사 기준을 읽는다. 촬영 누락은 shootkit-capture, 사진은 photo-listing, 실촬영은 판에 따라 be-live 또는 as24-nl로 보낸다. 나세르식 옵션 설명은 근거 있는 부위 컷만 part-visuals에 넘긴다. 판이 불명확하면 임의 혼합하지 않는다. 결과에 입력 식별자, 판, 규칙 커밋, 검사별 결과와 미실행 사유를 남긴다.

원본은 보존하고 별도 출력한다. 매물 근거가 있는 사실만 자막에 쓰고 차량번호와 개인 연락처는 제외한다.
벨기에 규칙 값은 scripts/shortform/be_locked_rules.json에서만 읽는다. 누락 시 중단한다.
검사 미실행은 통과로 기록하지 않는다. 외부 게시·유료 생성은 별도 승인 범위를 확인한다.

이전 자료는 이력 확인용이다. 과거 수치와 명령을 그대로 적용하지 않는다.
[bobae-feature-cut-shorts](references/bobae-feature-cut-shorts.md)
