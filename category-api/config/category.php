<?php

return [
    // 관리자 API 토큰: 서버 환경변수로만 받는다(코드·파일·커밋에 값을 쓰지 않는다). 회원 로그인 연동 전 임시 장치.
    'admin_token' => env('CATEGORY_ADMIN_TOKEN', ''),
    // 화면 주소(CORS). 쉼표로 여러 개.
    'origins' => array_values(array_filter(array_map('trim', explode(',', (string) env('CATEGORY_ORIGINS', 'http://localhost:5210,https://bobaekimboae.github.io'))))),
    // 노드 종류 · 상태 · 차량 유형 · 필드 종류 · 쓰임새(허브 결정 · 부의장 설계 v1 기준)
    'kinds' => ['primary', 'query', 'theme', 'shortcut', 'collection'],
    'statuses' => ['prep', 'pilot', 'open', 'closed'],
    'vehicle_types' => ['CAR', 'TRUCK', 'BIKE', 'CAMPING', 'CONSTRUCTION', 'MATERIAL_HANDLING', 'PARTS', 'ETC'],
    'field_types' => ['select', 'multiselect', 'range', 'number', 'text', 'boolean'],
    'usages' => ['filter', 'register', 'list', 'detail'],
    // 조건(query · theme)에서 쓸 수 있는 기본 칸(필드 사전에 없어도 매물 공통으로 있는 값)
    'base_fields' => ['vehicle_type', 'category', 'maker', 'model', 'model_year', 'price', 'mileage', 'fuel', 'seller_type', 'listed_at'],
    'ops' => ['=', '!=', '<', '<=', '>', '>=', 'in', 'not_in', 'between'],
];
