// 차량 정보 「두비카식 2열 + 오토스카우트 아이콘」 시안(&facts=overview, 2026-12-24).
// 위 요약 줄에 있는 연식 · 주행거리 · 연료 · 변속기는 여기서 뺀다. 요약 줄 주행거리는 정확한 km로 보여준다.
import { bbmSampleHorsepower } from "@proto/data/bbm-card-samples";
import type { Car } from "@proto/data";
import { matchesStockCategory } from "@proto/dealer-page/dealer-stock";
import { carFactGroups, carFacts, NO_INFO } from "./detail-local";

// 승용 매물에만 쓴다(트럭 · 바이크 · 건설기계 · 캠핑카는 항목이 달라 기존 화면 그대로, 원본 링크 카드를 쓰는 도이치 매물도 제외)
export const isOverviewMode = (car: Car | null) => !!car && !(car.truck || car.bike || car.heavy || car.virtualCategory || car.deutschSource) && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("facts") === "overview";

export type OverviewFact = { label: string; value: string; icon: string };

// 아이콘 원본(수정 없음)의 [배율, 가로 이동, 세로 이동]. 24 상자에서 보이는 면적 √(폭×높이)=18 · 중심 정중앙이 되도록 잰 값
const FIT: Record<string, [number, number, number]> = {
  color: [0.9, -0.03, 0.03], displacement: [1.005, -0.03, 0], doors: [0.962, 0, 0], drive: [0.949, 0, 0], gearbox: [1.15, -0.15, 0.28],
  "import-type": [1, 0, 0], inspection: [1.006, 0, 0], insurance: [0.949, 0, 0], interior: [1.006, 0, 0], lien: [1.006, 0, 0],
  owners: [1.091, 0, -0.5], power: [1.038, 0, 0.47], seats: [0.949, 0, 0], seller: [1.061, 0, 0], warranty: [0.949, 0, 0],
  year: [0.9, 0, 0], mileage: [1.002, 0, 0.03], fuel: [0.947, -0.5, -0.5], "fuel-electric": [0.896, 0, -0.3],
  cabrio: [0.991, 0, -0.5], coupe: [0.959, 0, 0], minivan: [0.931, 0, -0.5], other: [1.15, 0, 0], pickup: [0.991, 0, -0.5],
  sedan: [1.026, 0, 0], "small-car": [1.006, 0, 0], suv: [0.991, 0, -0.5], van: [0.931, 0, -0.5], wagon: [0.991, 0, -0.5],
};
const BODY_ICON: Record<string, string> = {
  세단: "sedan", SUV: "suv", 쿠페: "coupe", 스포츠카: "coupe", 컨버터블: "cabrio", 왜건: "wagon", 해치백: "small-car", 경차: "small-car",
  MPV: "minivan", RV: "minivan", 밴: "van", "밴(승합)": "van", 승합: "van", 픽업: "pickup", 픽업트럭: "pickup",
};
export function overviewIcon(icon: string) {
  const [scale, x, y] = FIT[icon] ?? [1, 0, 0];
  const body = Object.values(BODY_ICON).includes(icon) || icon === "other";
  return { path: body ? `bbm/bodytypes/autoscout-original/${icon}.svg` : `bbm/overview-icons/${icon}.svg`, transform: `scale(${scale}) translate(${(x / 24) * 100}%, ${(y / 24) * 100}%)` };
}

// 구동방식은 매물 데이터에 칸이 없다. 차명에 적힌 표기로만 정하고, 없으면 지어내지 않는다
function driveOf(car: Car) {
  const name = `${car.title} ${car.trim}`;
  if (/xDrive|4MATIC|4매틱|콰트로|quattro|AWD|4WD|사륜/i.test(name)) return "사륜구동";
  if (/sDrive|RWD|후륜/i.test(name)) return "후륜구동";
  if (/FWD|2WD\s*전륜|전륜/i.test(name)) return "전륜구동";
  return NO_INFO;
}
const importLabel = (value: string) => (/정식/.test(value) ? "정식수입" : /직수입|병행/.test(value) ? "직수입" : NO_INFO);

export function overviewTransmission(car: Car) {
  const value = carFacts(car).find(([label]) => label === "변속기")?.[1] ?? NO_INFO;
  if (value === NO_INFO) return undefined;
  return /스텝트로닉|자동|오토/.test(value) ? "오토" : value;
}

// 요약 줄 항목마다 붙이는 오토스카우트 아이콘(연식 · 주행거리 · 연료 · 변속기). 전기차만 충전 아이콘
export function overviewSpecIcon(item: string) {
  const icon = /km$/.test(item) ? "mileage" : /^\d{4}|^\d{2}년/.test(item) ? "year" : /^(오토|수동|자동|세미오토|CVT)/.test(item) ? "gearbox" : item === "전기" ? "fuel-electric" : "fuel";
  return overviewIcon(icon);
}

export function overviewFacts(car: Car): { main: OverviewFact[]; more: OverviewFact[] } {
  const facts = new Map(carFacts(car).map(([label, value]) => [label, value] as [string, string]));
  const groups = new Map(carFactGroups(car).flatMap((group) => group.rows));
  const get = (label: string) => facts.get(label) || NO_INFO;
  const body = get("바디타입");
  const imported = !matchesStockCategory(car, "국산차");
  const power = (groups.get("최고출력") ?? bbmSampleHorsepower(car.id)).split("(")[0].trim();
  const owners: OverviewFact = { label: "소유자 변경", value: groups.get("소유자 변경") ?? NO_INFO, icon: "owners" };
  const insurance: OverviewFact = { label: "보험이력", value: get("보험이력 조회"), icon: "insurance" };
  // 순서: 두비카와 같게 바디타입 → 배기량 → 마력 → 구동방식 → 공간 → 색, 그 뒤에 이력. 둘 다 10칸
  const main: OverviewFact[] = [
    { label: "바디타입", value: body, icon: BODY_ICON[body] ?? "other" },
    { label: "배기량", value: groups.get("배기량") ?? NO_INFO, icon: "displacement" },
    { label: "마력", value: power, icon: "power" },
    { label: "구동방식", value: driveOf(car), icon: "drive" },
    { label: "인승", value: get("인승"), icon: "seats" },
    { label: "도어 수", value: get("도어 수"), icon: "doors" },
    { label: "외관 색상", value: get("외관 색상"), icon: "color" },
    { label: "시트 색상", value: get("시트 색상"), icon: "interior" },
    owners,
    imported ? { label: "수입구분", value: importLabel(groups.get("정식/직수입 여부") ?? ""), icon: "import-type" } : insurance,
  ];
  const more: OverviewFact[] = [
    ...(imported ? [insurance] : []),
    { label: "성능점검", value: get("성능점검"), icon: "inspection" },
    { label: "압류/저당", value: groups.get("압류/저당") ?? NO_INFO, icon: "lien" },
    { label: "판매자 유형", value: get("판매자 유형"), icon: "seller" },
  ];
  return { main, more };
}
