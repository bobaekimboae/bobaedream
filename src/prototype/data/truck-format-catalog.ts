export type TruckFormatGroup = {
  name: string;
  subtypes: readonly string[];
};

export type TruckTypeNode = {
  label: string;
  value?: string;
  children?: readonly TruckTypeNode[];
};

const leaf = (label: string, value = label): TruckTypeNode => ({ label, value });
const branch = (label: string, children: readonly TruckTypeNode[], value = label): TruckTypeNode => ({ label, value, children });

// 구글 드라이브 원장 「엔카 매핑 작업」의 원형 분류.
// 먼저 엔카의 13개 형식 → 89개 세부유형을 기준 데이터로 고정하고,
// 보배드림식 통합·분리는 이 기준 위에서 별도 개편한다.
export const truckTypeTree: readonly TruckTypeNode[] = [
  branch("카고(화물)트럭", [leaf("카고(화물)트럭"), leaf("파워게이트"), leaf("트랜스/와이드 파워게이트")]),
  branch("윙바디/탑", [
    leaf("윙바디"), leaf("윙바디 파워게이트"), leaf("상승 윙바디"), leaf("저상형 윙바디"),
    leaf("냉동윙"), leaf("냉장윙"), leaf("보냉윙"), leaf("보온윙"), leaf("내장탑"), leaf("상승내장탑"),
    leaf("내장탑 파워게이트"), leaf("저상형 내장탑"), leaf("저상형 내장탑 파워게이트"), leaf("익스(하이)내장탑"),
    leaf("익스(하이)내장탑 파워게이트"), leaf("냉동탑"), leaf("냉동탑 파워게이트"), leaf("익스(하이)냉동탑"),
    leaf("익스(하이)냉동탑 파워게이트"), leaf("저상형 냉동탑"), leaf("냉장탑"), leaf("냉장탑 파워게이트"),
    leaf("익스(하이)냉장탑"), leaf("익스(하이)냉장탑 파워게이트"), leaf("저상형 냉장탑"), leaf("저상형 냉장탑 파워게이트"),
    leaf("보냉탑"), leaf("냉온장탑"), leaf("다용도탑"), leaf("씨티/워크스루밴"), leaf("이동/광고/응급차"),
    leaf("이동식 목욕차"), leaf("기타"),
  ]),
  branch("버스", [leaf("버스"), leaf("기타")]),
  branch("덤프/건설/중기", [leaf("덤프"), leaf("레미콘"), leaf("지게차"), leaf("굴삭기"), leaf("기타")]),
  branch("크레인 형태", [leaf("바가지차"), leaf("사다리차"), leaf("오가크레인"), leaf("집게차"), leaf("카고크레인"), leaf("활선차(고소작업)"), leaf("기타")]),
  branch("탱크로리", [leaf("LPG/LNG탱크로리"), leaf("버큠로리"), leaf("사료운반차"), leaf("살수차"), leaf("유류/액상탱크로리"), leaf("이동방제차"), leaf("주정운반차"), leaf("소맥분/분말탱크로리"), leaf("특수/케미컬(VOC,테플론)탱크로리"), leaf("기타")]),
  branch("캠핑카/캠핑 트레일러", [leaf("캠핑카"), leaf("캠핑트레일러")]),
  branch("폐기/음식물수송", [leaf("암롤/롤온"), leaf("압착진개"), leaf("압축진개"), leaf("진개덤프"), leaf("음식물수거"), leaf("노면청소차"), leaf("준설차"), leaf("재활용품수집차"), leaf("워킹플로어"), leaf("톱밥운반차"), leaf("기타")]),
  branch("활어차", [leaf("활어차")]),
  branch("차량견인/운송", [leaf("셀프로더"), leaf("언더리프트"), leaf("카케리어"), leaf("기타")]),
  branch("트렉터", [leaf("트렉터")]),
  branch("트레일러", [leaf("LPG/LNG트레일러"), leaf("곡물트레일러"), leaf("덤프트레일러"), leaf("로우베드/릴리리"), leaf("벌크시멘트트레일러"), leaf("윙트레일러"), leaf("유류/액상탱크트레일러"), leaf("컨테이너 샤시"), leaf("평판트레일러"), leaf("기타")]),
  branch("기타", [leaf("기타")]),
];

const flattenNodeValues = (nodes: readonly TruckTypeNode[]): string[] => nodes.flatMap((node) => [node.value ?? node.label, ...flattenNodeValues(node.children ?? [])]);
export const truckFormatCatalog: readonly TruckFormatGroup[] = truckTypeTree.map((node) => ({ name: node.value ?? node.label, subtypes: flattenNodeValues(node.children ?? []) }));

export const truckSubtypesFor = (format: string | null): readonly string[] => truckFormatCatalog.find((group) => group.name === format)?.subtypes ?? [];

// 카고 차급은 명칭만으로 실제 적재 규모를 가늠하기 어려워 퀵필터와 선택 시트에
// 대표 톤수를 두 번째 줄로 함께 표시한다. 실제 차량의 승인 톤수는 매물 정보가 기준이다.
export const truckCargoClassTonnage: Readonly<Record<string, string>> = {
  "경형": "1톤 이하",
  "소형": "1.4~2.5톤",
  "준중형": "2.5~3.5톤",
  "중형": "3.5~5톤",
  "준대형": "8~11톤",
  "대형": "14톤 이상",
};

// 카고 목록의 빠른 톤수 구간은 마이트럭 모바일 카고 화면과 같은 5개만 노출한다.
// 내부 차급 값은 유지해 기존 URL·트리·매물 데이터 연결을 깨지 않는다.
export const truckCargoQuickSpecs = ["1톤", "2.5톤", "5톤", "11톤", "14톤"] as const;

export const truckSubtypeSecondaryLabel = (format: string | null, subtype: string): string | null => (
  format === "카고(화물)트럭" ? truckCargoClassTonnage[subtype] ?? null : null
);

const findNode = (nodes: readonly TruckTypeNode[], value: string): TruckTypeNode | null => {
  for (const node of nodes) {
    if ((node.value ?? node.label) === value) return node;
    const nested = findNode(node.children ?? [], value);
    if (nested) return nested;
  }
  return null;
};

// 중간 그룹(예: 내장탑)을 선택하면 그 아래 실제 매물을 모두 포함한다.
export const truckSubtypeValuesForSelection = (format: string | null, subtype: string | null): readonly string[] => {
  if (!format || !subtype) return [];
  const root = truckTypeTree.find((node) => (node.value ?? node.label) === format);
  const node = root ? findNode(root.children ?? [], subtype) : null;
  return node ? flattenNodeValues(node.children?.length ? node.children : [node]) : [subtype];
};

// 트럭 형식 이미지는 한국·일본 상용차 체형을 기준으로 제작한 좌향 완전 측면 실사형을 사용한다.
// 적재용량·규격은 이미지가 아니라 알약칩으로 표시하며, 제조사는 브랜드 로고를 사용한다.
const truckFormatImages: Readonly<Record<string, string>> = {
  "카고(화물)트럭": "truck/types/autoscout-v01/cargo.png",
  "윙바디·탑차": "truck/types/autoscout-v01/wingbody.png",
  "윙바디/탑": "truck/types/autoscout-v01/wingbody.png",
  "냉장·냉동차": "truck/types/autoscout-v01/reefer.png",
  "버스": "truck/types/autoscout-v01/bus.png",
  "덤프·믹서": "truck/types/autoscout-v01/dump.png",
  "덤프·콘크리트차": "truck/types/autoscout-v01/dump.png",
  "덤프/건설/중기": "truck/types/autoscout-v01/dump.png",
  "크레인·고소작업차": "truck/types/autoscout-v01/crane.png",
  "크레인 형태": "truck/types/autoscout-v01/crane.png",
  "탱크로리": "truck/types/autoscout-v01/tanker.png",
  "캠핑카·카라반": "truck/types/autoscout-v01/motorhome.png",
  "캠핑카/캠핑 트레일러": "truck/types/autoscout-v01/motorhome.png",
  "환경·폐기물차": "truck/types/autoscout-v01/waste.png",
  "폐기/음식물수송": "truck/types/autoscout-v01/waste.png",
  "활어차": "truck/types/autoscout-v01/special.png",
  "견인·운송차": "truck/types/autoscout-v01/transport.png",
  "차량견인/운송": "truck/types/autoscout-v01/transport.png",
  "트랙터 헤드": "truck/types/autoscout-v01/tractor.png",
  "트랙터·헤드": "truck/types/autoscout-v01/tractor.png",
  "트렉터": "truck/types/autoscout-v01/tractor.png",
  "트랙터·트레일러": "truck/types/autoscout-v01/trailer.png",
  "트레일러": "truck/types/autoscout-v01/trailer.png",
  "특수차": "truck/types/autoscout-v01/special.png",
  "기타 화물차": "truck/types/autoscout-v01/other.png",
  "기타": "truck/types/autoscout-v01/other.png",
};

const truckSubtypeImages: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "카고(화물)트럭": {
    "경형": "truck/pilot/v14/truck_cargo_light_side_v14.webp",
    "소형": "truck/pilot/v14/truck_cargo_small_side_v14.webp",
    "준중형": "truck/pilot/v14/truck_cargo_semi_medium_side_v14.webp",
    "중형": "truck/pilot/v14/truck_cargo_medium_side_v14.webp",
    "준대형": "truck/pilot/v14/truck_cargo_quasi_large_side_v14.webp",
    "대형": "truck/pilot/v14/truck_cargo_large_side_v14.webp",
    "경형 트럭 (1톤 미만)": "truck/pilot/v13/truck_cargo_light_side_v13.webp",
    "1톤 트럭": "truck/pilot/v13/truck_cargo_small_side_v13.webp",
    "소형 트럭 (1.1~3.5톤)": "truck/pilot/v13/truck_cargo_semi_medium_side_v13.webp",
    "중형 트럭 (4~8.5톤)": "truck/pilot/v13/truck_cargo_medium_side_v13.webp",
    "대형 트럭 (9톤 이상)": "truck/pilot/v13/truck_cargo_large_side_v13.webp",
    "파워게이트": "truck/formats/v01/truck_subtype_powergate_v01.png",
    "트랜스/와이드 파워게이트": "truck/formats/v01/truck_subtype_transform_wide_powergate_v01.png",
  },
  "윙바디/탑": {
    "윙바디": "truck/formats/v04/truck_wingbody_porter2_side_v04.png",
    "윙바디 파워게이트": "truck/formats/v01/truck_subtype_wingbody_powergate_v01.png",
    "상승 윙바디": "truck/formats/v01/truck_subtype_rising_wingbody_v01.png",
    "저상형 윙바디": "truck/formats/v01/truck_subtype_low_floor_wingbody_v01.png",
    "냉동윙": "truck/formats/v01/truck_subtype_frozen_wing_v01.png",
    "냉장윙": "truck/formats/v01/truck_subtype_refrigerated_wing_v01.png",
    "보냉윙": "truck/formats/v01/truck_subtype_insulated_wing_v01.png",
    "보온윙": "truck/formats/v01/truck_subtype_heated_wing_v01.png",
    "내장탑": "truck/formats/v05/truck_dryvan_porter2_side_v05.png",
    "상승내장탑": "truck/formats/v01/truck_subtype_rising_dry_box_v01.png",
    "내장탑 파워게이트": "truck/formats/v01/truck_subtype_dry_box_powergate_v01.png",
    "저상형 내장탑": "truck/formats/v01/truck_subtype_low_floor_dry_box_v01.png",
    "저상형 내장탑 파워게이트": "truck/formats/v01/truck_subtype_low_floor_dry_box_powergate_v01.png",
    "익스(하이)내장탑": "truck/formats/v01/truck_subtype_extra_high_dry_box_v01.png",
    "익스(하이)내장탑 파워게이트": "truck/formats/v01/truck_subtype_extra_high_dry_box_powergate_v01.png",
    "냉동탑": "truck/formats/v01/truck_subtype_frozen_box_v01.png",
    "냉동탑 파워게이트": "truck/formats/v01/truck_subtype_frozen_box_powergate_v01.png",
    "익스(하이)냉동탑": "truck/formats/v01/truck_subtype_extra_high_frozen_box_v01.png",
    "익스(하이)냉동탑 파워게이트": "truck/formats/v01/truck_subtype_extra_high_frozen_box_powergate_v01.png",
    "저상형 냉동탑": "truck/formats/v01/truck_subtype_low_floor_frozen_box_v01.png",
    "냉장탑": "truck/formats/v01/truck_subtype_refrigerated_box_v01.png",
    "냉장탑 파워게이트": "truck/formats/v01/truck_subtype_refrigerated_box_powergate_v01.png",
    "익스(하이)냉장탑": "truck/formats/v01/truck_subtype_extra_high_refrigerated_box_v01.png",
    "익스(하이)냉장탑 파워게이트": "truck/formats/v01/truck_subtype_extra_high_refrigerated_box_powergate_v01.png",
    "저상형 냉장탑": "truck/formats/v01/truck_subtype_low_floor_refrigerated_box_v01.png",
    "저상형 냉장탑 파워게이트": "truck/formats/v01/truck_subtype_low_floor_refrigerated_box_powergate_v01.png",
    "보냉탑": "truck/formats/v01/truck_subtype_insulated_box_v01.png",
    "냉온장탑": "truck/formats/v01/truck_subtype_dual_temperature_box_v01.png",
    "다용도탑": "truck/formats/v05/truck_multipurpose_porter2_side_v05.png",
    "씨티/워크스루밴": "truck/formats/v05/truck_cityvan_porter2_side_v05.png",
    "이동/광고/응급차": "truck/formats/v01/truck_subtype_mobile_ad_emergency_v01.png",
    "이동식 목욕차": "truck/formats/v01/truck_subtype_mobile_bath_v01.png",
    "기타": "truck/formats/v01/truck_subtype_other_box_v01.png",
  },
  "버스": {
    "버스": "truck/formats/v01/truck_subtype_bus_v01.png",
    "기타": "truck/formats/v01/truck_subtype_bus_other_v01.png",
  },
  "덤프/건설/중기": {
    "덤프": "truck/formats/v01/truck_subtype_dump_v01.png",
    "레미콘": "truck/formats/v01/truck_subtype_concrete_mixer_v01.png",
    "지게차": "truck/formats/v01/truck_subtype_forklift_v01.png",
    "굴삭기": "truck/formats/v01/truck_subtype_excavator_v01.png",
    "기타": "truck/formats/v01/truck_subtype_heavy_other_v01.png",
  },
  "크레인 형태": {
    "바가지차": "truck/formats/v01/truck_subtype_bucket_truck_v01.png",
    "사다리차": "truck/formats/v01/truck_subtype_ladder_truck_v01.png",
    "오가크레인": "truck/formats/v01/truck_subtype_auger_crane_v01.png",
    "집게차": "truck/formats/v01/truck_subtype_grapple_truck_v01.png",
    "카고크레인": "truck/pilot/v02/truck_type_cargo_crane_side_v02.png",
    "활선차(고소작업)": "truck/formats/v01/truck_subtype_live_line_aerial_v01.png",
    "기타": "truck/formats/v01/truck_subtype_mobile_crane_other_v01.png",
  },
  "탱크로리": {
    "LPG/LNG탱크로리": "truck/formats/v01/truck_subtype_lpg_lng_tanker_v01.png",
    "버큠로리": "truck/formats/v01/truck_subtype_vacuum_tanker_v01.png",
    "사료운반차": "truck/formats/v01/truck_subtype_feed_carrier_v01.png",
    "살수차": "truck/formats/v01/truck_subtype_water_sprinkler_v01.png",
    "유류/액상탱크로리": "truck/pilot/v02/truck_type_tanker_side_v02.png",
    "이동방제차": "truck/formats/v01/truck_subtype_mobile_sprayer_v01.png",
    "소맥분/분말탱크로리": "truck/formats/v01/truck_subtype_powder_tanker_v01.png",
    "특수/케미컬(VOC,테플론)탱크로리": "truck/formats/v01/truck_subtype_chemical_tanker_v01.png",
    "기타": "truck/formats/v01/truck_subtype_tanker_other_v01.png",
  },
  "캠핑카/캠핑 트레일러": {
    "캠핑카": "truck/formats/v01/truck_subtype_motorhome_v01.png",
    "캠핑트레일러": "truck/formats/v01/truck_subtype_camper_trailer_v01.png",
  },
  "폐기/음식물수송": {
    "암롤/롤온": "truck/formats/v01/truck_subtype_hook_lift_v01.png",
    "압착진개": "truck/formats/v01/truck_subtype_refuse_packer_v01.png",
    "압축진개": "truck/formats/v01/truck_subtype_compression_refuse_v01.png",
    "진개덤프": "truck/formats/v01/truck_subtype_refuse_dump_v01.png",
    "음식물수거": "truck/formats/v01/truck_subtype_food_waste_v01.png",
    "노면청소차": "truck/formats/v01/truck_subtype_road_sweeper_v01.png",
    "준설차": "truck/formats/v01/truck_subtype_sewer_dredger_v01.png",
    "재활용품수집차": "truck/formats/v01/truck_subtype_recycling_collector_v01.png",
    "워킹플로어": "truck/formats/v01/truck_subtype_walking_floor_v01.png",
    "톱밥운반차": "truck/formats/v01/truck_subtype_sawdust_carrier_v01.png",
    "기타": "truck/formats/v01/truck_subtype_waste_other_v01.png",
  },
  "활어차": {
    "활어차": "truck/formats/v01/truck_subtype_live_fish_v01.png",
  },
  "차량견인/운송": {
    "셀프로더": "truck/formats/v01/truck_subtype_self_loader_v01.png",
    "언더리프트": "truck/formats/v01/truck_subtype_underlift_v01.png",
    "카케리어": "truck/formats/v01/truck_subtype_car_carrier_v01.png",
    "기타": "truck/formats/v01/truck_subtype_vehicle_transport_other_v01.png",
  },
  "트렉터": {
    "트렉터": "truck/formats/v01/truck_subtype_tractor_v01.png",
  },
  "트레일러": {
    "LPG/LNG트레일러": "truck/pilot/v04/truck_trailer_gas_tanker_side_v04.png",
    "곡물트레일러": "truck/pilot/v04/truck_trailer_grain_hopper_side_v04.png",
    "덤프트레일러": "truck/pilot/v04/truck_trailer_dump_side_v04.png",
    "로우베드/릴리리": "truck/pilot/v04/truck_trailer_lowbed_side_v04.png",
    "벌크시멘트트레일러": "truck/pilot/v04/truck_trailer_bulk_cement_side_v04.png",
    "윙트레일러": "truck/pilot/v04/truck_trailer_wing_side_v04.png",
    "유류/액상탱크트레일러": "truck/pilot/v04/truck_trailer_tanker_side_v04.png",
    "컨테이너 샤시": "truck/pilot/v04/truck_trailer_container_chassis_side_v04.png",
    "평판트레일러": "truck/pilot/v04/truck_trailer_flatbed_side_v04.png",
    "차량·장비운반 트레일러": "truck/pilot/v04/truck_trailer_equipment_side_v04.png",
    "코일·철판운송 트레일러": "truck/pilot/v04/truck_trailer_coil_side_v04.png",
    "냉장·냉동 트레일러": "truck/pilot/v04/truck_trailer_refrigerated_side_v04.png",
    "기타": "truck/formats/v01/truck_subtype_trailer_other_v01.png",
  },
  "특수차": {
    "특수운반차": "truck/pilot/v12/truck_special_transport_group_side_v12.png",
    "이동서비스차": "truck/pilot/v12/truck_special_mobile_service_group_side_v12.png",
    "공공·안전차": "truck/pilot/v12/truck_special_public_safety_group_side_v12.png",
    "지원차": "truck/pilot/v12/truck_special_support_group_side_v12.png",
    "활어차": "truck/pilot/v12/truck_special_live_fish_side_v12.png",
    "특수운반차 - 동물·가축운반차": "truck/pilot/v12/truck_special_livestock_side_v12.png",
    "특수운반차 - 보틀카·루트배송차": "truck/pilot/v12/truck_special_bottle_route_side_v12.png",
    "특수운반차 - 기타": "truck/pilot/v12/truck_special_other_transport_side_v12.png",
    "이동서비스차 - 광고·홍보·상담차": "truck/pilot/v12/truck_special_advertising_consulting_side_v12.png",
    "이동서비스차 - 이동검진차": "truck/pilot/v12/truck_special_medical_exam_side_v12.png",
    "이동서비스차 - 이동식 목욕·복지차": "truck/pilot/v12/truck_special_bath_welfare_side_v12.png",
    "이동서비스차 - 푸드트럭": "truck/pilot/v12/truck_special_food_truck_side_v12.png",
    "이동서비스차 - 이동급식차": "truck/pilot/v12/truck_special_mobile_catering_side_v12.png",
    "이동서비스차 - 이동전시·교육차": "truck/pilot/v12/truck_special_exhibition_education_side_v12.png",
    "이동서비스차 - 이동공연·무대차": "truck/pilot/v12/truck_special_stage_side_v12.png",
    "이동서비스차 - 이동도서관": "truck/pilot/v12/truck_special_library_side_v12.png",
    "이동서비스차 - 방송·중계차": "truck/pilot/v12/truck_special_broadcast_side_v12.png",
    "이동서비스차 - 이동집무차": "truck/pilot/v12/truck_special_mobile_office_side_v12.png",
    "공공·안전차 - 구급·의료차": "truck/pilot/v12/truck_special_ambulance_medical_side_v12.png",
    "공공·안전차 - 방역·소독차": "truck/pilot/v12/truck_special_disinfection_side_v12.png",
    "공공·안전차 - 소방차": "truck/pilot/v12/truck_special_fire_side_v12.png",
    "공공·안전차 - 도로정비차": "truck/pilot/v12/truck_special_road_maintenance_side_v12.png",
    "공공·안전차 - 경찰차": "truck/pilot/v12/truck_special_police_side_v12.png",
    "공공·안전차 - 군용·공공특수차": "truck/pilot/v12/truck_special_military_public_side_v12.png",
    "지원차 - 이동정비차": "truck/pilot/v12/truck_special_mobile_repair_side_v12.png",
    "지원차 - 전원·발전차": "truck/pilot/v12/truck_special_generator_side_v12.png",
    "지원차 - 항공지원차": "truck/pilot/v12/truck_special_aviation_support_side_v12.png",
    "지원차 - 다목적 특수차": "truck/pilot/v12/truck_special_multipurpose_side_v12.png",
    "기타 특수차": "truck/pilot/v12/truck_special_other_special_side_v12.png",
  },
  "기타": {
    "기타": "truck/formats/v01/truck_subtype_other_v01.png",
  },
};

const formatImageAliases: Readonly<Record<string, string>> = {
  "윙바디·탑차": "윙바디/탑",
  "덤프·믹서": "덤프/건설/중기",
  "덤프·콘크리트차": "덤프/건설/중기",
  "크레인·고소작업차": "크레인 형태",
  "환경·폐기물차": "폐기/음식물수송",
  "견인·운송차": "차량견인/운송",
  "트랙터·트레일러": "트랙터 헤드",
  "캠핑카·카라반": "캠핑카/캠핑 트레일러",
  "기타": "기타 화물차",
};

const subtypeImageAliases: Readonly<Record<string, string>> = {
  "내장탑 - 일반": "내장탑", "내장탑 - 하이탑·익스탑": "익스(하이)내장탑", "내장탑 - 저상형": "저상형 내장탑", "내장탑 - 상승형": "상승내장탑",
  "익스(하이)탑": "익스(하이)내장탑", "저상 내장탑": "저상형 내장탑", "씨티밴(워크스루밴)": "씨티/워크스루밴", "이동·광고·응급차": "이동/광고/응급차",
  "냉동탑 - 일반": "냉동탑", "냉동탑 - 하이탑·익스탑": "익스(하이)냉동탑", "냉동탑 - 저상형": "저상형 냉동탑",
  "워크스루밴": "씨티/워크스루밴", "레미콘·믹서트럭": "레미콘", "고소작업차": "바가지차", "오거크레인": "오가크레인", "활선차": "활선차(고소작업)",
  "유류 탱크로리": "유류/액상탱크로리", "LPG·LNG 탱크로리": "LPG/LNG탱크로리", "분말 탱크로리": "소맥분/분말탱크로리", "케미컬 탱크로리": "특수/케미컬(VOC,테플론)탱크로리",
  "암롤": "암롤/롤온", "음식물수거차": "음식물수거", "압착진개차": "압착진개", "압축진개차": "압축진개", "재활용품수거차": "재활용품수집차", "무빙플로어": "워킹플로어", "우드칩·톱밥 운반차": "톱밥운반차",
  "레커·구난차": "언더리프트", "카캐리어": "카케리어", "컨테이너 섀시": "컨테이너 샤시", "덤프 트레일러": "덤프트레일러", "평판 트레일러": "평판트레일러", "저상·로우베드 트레일러": "로우베드/릴리리", "윙·탑 트레일러": "윙트레일러", "유류·액상 탱크 트레일러": "유류/액상탱크트레일러", "LPG·LNG 탱크 트레일러": "LPG/LNG트레일러", "벌크시멘트 트레일러": "벌크시멘트트레일러", "호퍼·곡물 트레일러": "곡물트레일러",
  "일체형 캠핑카 - 캠퍼밴": "캠핑카", "카라반·캠핑트레일러": "캠핑트레일러", "특수운반차 - 활어차": "활어차",
  "LPG 탱크로리": "LPG/LNG탱크로리", "분말(벌크) 탱크로리": "소맥분/분말탱크로리", "트랙터": "트렉터",
  "언더리프트(렉카·구난)": "언더리프트", "LPG 트레일러": "LPG/LNG트레일러", "곡물 트레일러": "곡물트레일러",
  "로우베드": "로우베드/릴리리", "BCT 벌크(벌크시멘트)": "벌크시멘트트레일러", "윙 트레일러": "윙트레일러", "유류 탱크 트레일러": "유류/액상탱크트레일러",
};

export const truckSubtypeLabel = (subtype: string) => subtype.includes(" - ") ? subtype.split(" - ").at(-1) ?? subtype : subtype;
export const truckFormatImageFor = (format: string) => truckFormatImages[format] ?? truckFormatImages[formatImageAliases[format]] ?? null;

// 2026-12-23 「이렇게 가자는거지」(초톳 카테고리 시트): 트럭 유형 고르기 창은 선 아이콘(1단계 13종 · 세부유형 90종)이 기본이고, 이전 실사는 주소 끝 `&truckicon=photo`로만 본다.
const truckFormatLineIcons: Readonly<Record<string, string>> = {
  "카고(화물)트럭": "cargo", "윙바디/탑": "wing_box", "버스": "bus", "덤프/건설/중기": "dump", "크레인 형태": "crane",
  "탱크로리": "tank", "캠핑카/캠핑 트레일러": "camper", "폐기/음식물수송": "waste", "활어차": "live_fish",
  "차량견인/운송": "towing", "트렉터": "tractor", "트레일러": "trailer", "기타": "etc",
};
const truckSubtypeLineIcons: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "카고(화물)트럭": { "카고(화물)트럭": "cargo", "파워게이트": "cargo_gate", "트랜스/와이드 파워게이트": "cargo_gate_wide" },
  "윙바디/탑": { "윙바디": "wing", "윙바디 파워게이트": "wing_gate", "상승 윙바디": "wing_lift", "저상형 윙바디": "wing_low", "냉동윙": "wing_frozen", "냉장윙": "wing_chilled", "보냉윙": "wing_keep_cold", "보온윙": "wing_keep_warm", "내장탑": "box", "상승내장탑": "box_lift", "내장탑 파워게이트": "box_gate", "저상형 내장탑": "box_low", "저상형 내장탑 파워게이트": "box_low_gate", "익스(하이)내장탑": "box_high", "익스(하이)내장탑 파워게이트": "box_high_gate", "냉동탑": "frozen", "냉동탑 파워게이트": "frozen_gate", "익스(하이)냉동탑": "frozen_high", "익스(하이)냉동탑 파워게이트": "frozen_high_gate", "저상형 냉동탑": "frozen_low", "냉장탑": "chilled", "냉장탑 파워게이트": "chilled_gate", "익스(하이)냉장탑": "chilled_high", "익스(하이)냉장탑 파워게이트": "chilled_high_gate", "저상형 냉장탑": "chilled_low", "저상형 냉장탑 파워게이트": "chilled_low_gate", "보냉탑": "keep_cold", "냉온장탑": "cold_warm", "다용도탑": "multi", "씨티/워크스루밴": "walk_through", "이동/광고/응급차": "ad_ambulance", "이동식 목욕차": "bath", "기타": "box_etc" },
  "버스": { "버스": "bus", "기타": "bus_etc" },
  "덤프/건설/중기": { "덤프": "dump", "레미콘": "mixer", "지게차": "forklift", "굴삭기": "excavator", "기타": "dump_etc" },
  "크레인 형태": { "바가지차": "aerial", "사다리차": "ladder", "오가크레인": "auger", "집게차": "grapple", "카고크레인": "cargo_crane", "활선차(고소작업)": "live_line", "기타": "crane_etc" },
  "탱크로리": { "LPG/LNG탱크로리": "tank_gas", "버큠로리": "vacuum", "사료운반차": "feed", "살수차": "water", "유류/액상탱크로리": "tank_fuel", "이동방제차": "disinfect", "주정운반차": "alcohol", "소맥분/분말탱크로리": "tank_powder", "특수/케미컬(VOC,테플론)탱크로리": "tank_chemical", "기타": "tank_etc" },
  "캠핑카/캠핑 트레일러": { "캠핑카": "camper", "캠핑트레일러": "camping_trailer" },
  "폐기/음식물수송": { "암롤/롤온": "arm_roll", "압착진개": "press_pack", "압축진개": "compactor", "진개덤프": "waste_dump", "음식물수거": "food_waste", "노면청소차": "sweeper", "준설차": "dredge", "재활용품수집차": "recycle", "워킹플로어": "walking_floor", "톱밥운반차": "sawdust", "기타": "waste_etc" },
  "활어차": { "활어차": "live_fish" },
  "차량견인/운송": { "셀프로더": "self_loader", "언더리프트": "wrecker", "카케리어": "car_carrier", "기타": "tow_etc" },
  "트렉터": { "트렉터": "tractor" },
  "트레일러": { "LPG/LNG트레일러": "tr_gas", "곡물트레일러": "tr_grain", "덤프트레일러": "tr_dump", "로우베드/릴리리": "tr_lowbed", "벌크시멘트트레일러": "tr_bulk", "윙트레일러": "tr_wing", "유류/액상탱크트레일러": "tr_fuel", "컨테이너 샤시": "tr_container", "평판트레일러": "tr_flatbed", "기타": "tr_etc" },
  "기타": { "기타": "etc" },
};
const useTruckLineIcons = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("truckicon") !== "photo";
export const truckTypePickerImageFor = (format: string) => {
  const icon = useTruckLineIcons() ? truckFormatLineIcons[format] : undefined;
  return icon ? `truck/types/line-v01/${icon}.svg` : truckFormatImageFor(format);
};
export const truckSubtypePickerImageFor = (format: string | null, subtype: string) => {
  const icon = format && useTruckLineIcons() ? truckSubtypeLineIcons[format]?.[subtype] : undefined;
  return icon ? `truck/types/line-v01/sub/${icon}.svg` : truckSubtypeImageFor(format, subtype);
};
export const truckSubtypeImageFor = (format: string | null, subtype: string) => {
  if (!format) return null;
  const imageFormat = formatImageAliases[format] ?? format;
  const imageSubtype = subtypeImageAliases[subtype] ?? subtype;
  return truckSubtypeImages[imageFormat]?.[imageSubtype] ?? null;
};

export const normalizeTruckFormatSelection = (format: string | null, subtype: string | null) => {
  if (!format) return { format: null, subtype: null };
  const formatAliases: Readonly<Record<string, string>> = {
    "1톤트럭": "카고(화물)트럭", "화물트럭": "카고(화물)트럭", "카고트럭": "카고(화물)트럭",
    "윙바디·탑차": "윙바디/탑", "냉장·냉동차": "윙바디/탑",
    "덤프·믹서": "덤프/건설/중기", "덤프·콘크리트차": "덤프/건설/중기",
    "크레인·고소작업차": "크레인 형태", "환경·폐기물차": "폐기/음식물수송",
    "견인·운송차": "차량견인/운송", "트랙터 헤드": "트렉터", "트랙터·헤드": "트렉터",
    "캠핑카·카라반": "캠핑카/캠핑 트레일러", "기타 화물차": "기타",
  };
  let aliasedFormat = formatAliases[format] ?? format;
  let aliasedSubtype = subtype;

  if (format === "특수차") {
    aliasedFormat = subtype === "특수운반차 - 활어차" ? "활어차" : "기타";
    aliasedSubtype = subtype === "특수운반차 - 활어차" ? "활어차" : "기타";
  } else if (aliasedFormat === "카고(화물)트럭") {
    const legacyCargo = new Set(["경형", "소형", "준중형", "중형", "준대형", "대형", "경형 트럭 (1톤 미만)", "1톤 트럭", "소형 트럭 (1.1~3.5톤)", "중형 트럭 (4~8.5톤)", "대형 트럭 (9톤 이상)", "1톤트럭", "경형트럭", "경형 트럭", "카고트럭", "화물트럭"]);
    if (!aliasedSubtype || legacyCargo.has(aliasedSubtype)) aliasedSubtype = "카고(화물)트럭";
  } else if (aliasedFormat === "윙바디/탑") {
    aliasedSubtype = ({
      "내장탑 - 일반": "내장탑", "내장탑 - 하이탑·익스탑": "익스(하이)내장탑", "내장탑 - 저상형": "저상형 내장탑", "내장탑 - 상승형": "상승내장탑",
      "냉동탑 - 일반": "냉동탑", "냉동탑 - 하이탑·익스탑": "익스(하이)냉동탑", "냉동탑 - 저상형": "저상형 냉동탑",
      "저상 내장탑": "저상형 내장탑", "익스(하이)탑": "익스(하이)내장탑", "씨티밴(워크스루밴)": "씨티/워크스루밴", "이동·광고·응급차": "이동/광고/응급차",
    } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "버스") {
    if (!aliasedSubtype || ["소형버스", "준중형버스", "중형버스", "대형버스", "특수버스"].includes(aliasedSubtype)) aliasedSubtype = "버스";
  } else if (aliasedFormat === "덤프/건설/중기") {
    aliasedSubtype = ({ "레미콘·믹서트럭": "레미콘", "콘크리트 펌프카": "기타" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "크레인 형태") {
    aliasedSubtype = ({ "고소작업차": "바가지차", "오거크레인": "오가크레인", "활선차": "활선차(고소작업)", "셀프크레인": "카고크레인", "기타 크레인·작업차": "기타" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "탱크로리") {
    aliasedSubtype = ({ "LPG·LNG 탱크로리": "LPG/LNG탱크로리", "LPG 탱크로리": "LPG/LNG탱크로리", "유류 탱크로리": "유류/액상탱크로리", "벌크 탱크로리": "소맥분/분말탱크로리", "분말(벌크) 탱크로리": "소맥분/분말탱크로리", "분말 탱크로리": "소맥분/분말탱크로리", "케미컬 탱크로리": "특수/케미컬(VOC,테플론)탱크로리", "기타 탱크로리": "기타" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "캠핑카/캠핑 트레일러") {
    aliasedSubtype = ({ "일체형 캠핑카 - 캠퍼밴": "캠핑카", "카라반·캠핑트레일러": "캠핑트레일러", "기타 캠핑차": "캠핑카" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "폐기/음식물수송") {
    aliasedSubtype = ({ "암롤": "암롤/롤온", "압착진개차": "압착진개", "압축진개차": "압축진개", "음식물수거차": "음식물수거", "재활용품수거차": "재활용품수집차", "무빙플로어": "워킹플로어", "우드칩·톱밥 운반차": "톱밥운반차", "진공흡입·세정차": "기타", "기타 환경차": "기타" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "차량견인/운송") {
    aliasedSubtype = ({ "레커·구난차": "언더리프트", "언더리프트(렉카·구난)": "언더리프트", "카캐리어": "카케리어", "세이프티로더": "셀프로더", "기타 견인·운송차": "기타" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "트렉터") {
    aliasedSubtype = "트렉터";
  } else if (aliasedFormat === "트레일러") {
    aliasedSubtype = ({ "LPG 트레일러": "LPG/LNG트레일러", "LPG·LNG 탱크 트레일러": "LPG/LNG트레일러", "곡물 트레일러": "곡물트레일러", "호퍼·곡물 트레일러": "곡물트레일러", "덤프 트레일러": "덤프트레일러", "로우베드": "로우베드/릴리리", "저상·로우베드 트레일러": "로우베드/릴리리", "BCT 벌크(벌크시멘트)": "벌크시멘트트레일러", "윙 트레일러": "윙트레일러", "윙·탑 트레일러": "윙트레일러", "유류 탱크 트레일러": "유류/액상탱크트레일러", "유류·액상 탱크 트레일러": "유류/액상탱크트레일러", "컨테이너 섀시": "컨테이너 샤시", "평판 트레일러": "평판트레일러", "기타 트레일러": "기타", "차량·장비운반 트레일러": "로우베드/릴리리", "코일·철판운송 트레일러": "평판트레일러", "냉장·냉동 트레일러": "윙트레일러" } as Record<string, string>)[aliasedSubtype ?? ""] ?? aliasedSubtype;
  } else if (aliasedFormat === "활어차") {
    aliasedSubtype = "활어차";
  } else if (aliasedFormat === "기타") {
    aliasedSubtype = "기타";
  }

  const safeFormat = truckFormatCatalog.some((group) => group.name === aliasedFormat) ? aliasedFormat : null;
  const safeSubtype = safeFormat && truckSubtypesFor(safeFormat).includes(aliasedSubtype ?? "") ? aliasedSubtype : null;
  return { format: safeFormat, subtype: safeSubtype };
};
