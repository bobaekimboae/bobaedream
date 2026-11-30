import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type SyntheticEvent } from "react";
import { Cross2Icon } from "@radix-ui/react-icons";
import { asset, displayListPlace, placeSidoGugun, sellerAvatar, sellerLabel, sellerRealPhoto, type Car } from "../data";
import { bbmCardBadges, bbmCardSpec, bbmSampleHorsepower } from "../data/bbm-card-samples";
import { oldCarGeneration } from "../data/old-car-generation-v01";
import { truckFormatCatalog } from "../data/truck-format-catalog";
import { normalizedListThumb } from "./list-thumbs";
import { thumbnailPostedText } from "./thumbnail-posted";
import { useViewedListing } from "./viewed-listings";
import { truckPlaceV09 } from "../truck/scenario-v09";
import { formatLocalListingPrice, localPriceDisclosure, translateListingText, useListingLocale } from "./listing-i18n";
import "./bbm-tokens.css";
import "./thumbnail-states.css";
import "./bbm-bottom-gnb6.css";

// QF-091: 개발 시안(dev.bbmuseum.co.kr/car/list) 원본과 같은 목록 부품. 수치·아이콘은 원본에서 뽑은 값(bbm-tokens.css, public/assets/bbm/).

export const bbmIcon = (name: string) => asset(`bbm/${name}.svg`);

type HeadlineTone = "default" | "blue";
type HeadlinePosition = "top" | "photo-top" | "after-model";

const headlinePositionLinks: Array<{ short: string; label: string; tone: HeadlineTone }> = [
  { short: "3 기본", label: "세부모델 아래 · 기본색", tone: "default" },
  { short: "3B 블루", label: "세부모델 아래 · 보배드림 블루", tone: "blue" },
];

function getHeadlineTone(): HeadlineTone {
  return new URLSearchParams(window.location.search).get("titlecolor") === "blue" ? "blue" : "default";
}

function getHeadlinePosition(): HeadlinePosition {
  const position = new URLSearchParams(window.location.search).get("titlepos");
  if (position === "top" || position === "photo-top") return position;
  return "after-model";
}

export function BbmHeadlinePreviewLinks() {
  const selectedTone = getHeadlineTone();
  const hrefFor = (tone: HeadlineTone) => {
    const params = new URLSearchParams(window.location.search);
    params.set("titlepos", "after-model");
    if (tone === "blue") params.set("titlecolor", "blue");
    else params.delete("titlecolor");
    return `${window.location.pathname}?${params.toString()}`;
  };
  return (
    <nav className="bbm-headline-preview" aria-label="제목 3번 색상 시안">
      <strong>제목 3번 색상 비교</strong>
      <div className="bbm-headline-preview__links">
        {headlinePositionLinks.map((item) => {
          const isSelected = selectedTone === item.tone;
          return <a key={item.tone} href={hrefFor(item.tone)} className={isSelected ? "is-selected" : ""} aria-current={isSelected ? "page" : undefined} aria-label={`${item.short} — ${item.label}`} title={item.label}>{item.short}</a>;
        })}
      </div>
    </nav>
  );
}

// ── 차량 유형 줄. 초톳 슬롯 기준의 동일 높이·바닥선 실사 컷을 쓰고, 선택 시 기존 내부 필터 값은 유지한다.
export const bbmCategoryItems: Array<[value: string, image: string, label?: string]> = [
  ["중고차", "category-photo/vehicle_type_car_v01.png", "중고차"],
  ["트럭 · 특장", "category-photo/vehicle_type_cargo_truck_v03.png", "화물/특장"],
  ["바이크", "category-photo/vehicle_type_bike_v01.png"],
  ["캠핑카", "category-photo/vehicle_type_motorhome_v01.png", "캠핑카"],
  ["올드카", "category-photo/vehicle_type_old_car_v02.png"],
  ["건설기계", "category-photo/vehicle_type_construction_v01.png", "건설기계(덤프/지게차)"],
  ["부품 · 용품", "category-photo/vehicle_type_parts_v01.png"],
];

type BbmCategoryChild = {
  label: string;
  value: string;
  detail?: string;
};

type BbmCategoryGroup = {
  value: string;
  label: string;
  icon: string;
  children: readonly BbmCategoryChild[];
};

const categoryIcon = (file: string) => `category/icons/v01/${file}`;

// 노션에서 전달받은 원본 SVG 7개를 그대로 쓰고, 초톳처럼 상위는 아이콘·하위는 알약칩으로 분리한다.
// 사용자가 명시하지 않은 하위 분류는 임의로 만들지 않고 "전체"만 둔다.
export const bbmCategoryGroups: readonly BbmCategoryGroup[] = [
  // 전체차량(2026-10-10 「중고차 좌측에 전체 차량 추가, 전체차량은 모든 차량 카테고리 포함」): 노션 오토스카우트 「여러 차종·바디타입」 원본 SVG. 값 「전체」 = 모든 카테고리 섞음 목록
  {
    value: "전체",
    label: "전체차량",
    icon: categoryIcon("category_all_vehicles_v01.svg"),
    // 아래 알약에는 모든 카테고리를 보여준다(2026-10-10 「밑에 중고차 등 카테고리 보이게」): 전체차량 하나만 보이면 비어 보였다
    children: [
      { label: "전체차량", value: "전체" },
      { label: "중고차", value: "중고차" },
      { label: "트럭 · 특장", value: "트럭 · 특장" },
      { label: "바이크", value: "바이크" },
      { label: "캠핑카", value: "캠핑카" },
      { label: "건설기계", value: "건설기계" },
      { label: "자재운반장비", value: "자재운반장비" },
      { label: "부품/용품", value: "부품 · 용품" },
    ],
  },
  {
    value: "중고차",
    label: "중고차",
    icon: categoryIcon("category_used_car_v01.svg"),
    children: [
      // 전체중고차 = 중고차에 한함(승용 중고차 목록). 이전에는 「전체차량」(값 「전체」)이 여기 있어 중고차의 전체로 읽혔다
      { label: "전체중고차", value: "중고차" },
      { label: "국산차", value: "국산차" },
      { label: "수입차", value: "수입차" },
      { label: "전기차", value: "전기차" },
      { label: "리스/렌트차량", value: "리스/렌트차량" },
      { label: "서울오토갤러리", value: "서울오토갤러리" },
      { label: "도이치오토월드", value: "도이치오토월드" },
      { label: "SK V1 모터스", value: "SK V1 모터스" },
      { label: "브랜드 인증중고차", value: "브랜드 인증중고차" },
      { label: "매매단지별 검색", value: "매매단지별 검색" },
      { label: "팔린매물", value: "팔린매물" },
      { label: "장애인차", value: "장애인차" },
    ],
  },
  // 테마별 중고차(2026-10-11 「테마별 중고차를 독립시켜서 슈퍼카 · JDM · 튜닝·커스텀카 · 셀럽카 등 배치」): 중고차의 기준 분류(국산·수입·전기 …)와 취향 테마를 나눈다.
  // 매매단지(서울오토갤러리 · 도이치오토월드 …)는 「일단 중고차 아래」 둔다. JDM · 튜닝·커스텀카 · 셀럽카는 알약만 있고 매물은 아직 없다.
  // 아이콘은 노션 「N_독일_오토스카우트 24」 icons-sprite symbol-42(하트 자동차) 원본 그대로.
  {
    value: "테마별 중고차",
    label: "테마별 중고차",
    icon: categoryIcon("category_theme_used_car_v01.svg"),
    children: [
      { label: "슈퍼카", value: "슈퍼카" },
      { label: "럭셔리카", value: "럭셔리카" },
      { label: "올드카", value: "올드카" },
      { label: "레어카", value: "레어카" },
      { label: "JDM", value: "JDM" },
      { label: "튜닝·커스텀카", value: "튜닝·커스텀카" },
      { label: "셀럽카", value: "셀럽카" },
    ],
  },
  {
    value: "트럭 · 특장",
    label: "트럭 · 특장",
    icon: categoryIcon("category_truck_special_v01.svg"),
    children: [
      { label: "전체", value: "트럭 · 특장" },
      ...truckFormatCatalog.map((group) => ({ label: group.name, value: "트럭 · 특장", detail: group.name })),
    ],
  },
  {
    value: "바이크",
    label: "바이크",
    icon: categoryIcon("category_bike_v01.svg"),
    children: [{ label: "전체", value: "바이크" }],
  },
  {
    value: "캠핑카",
    label: "캠핑카",
    icon: categoryIcon("category_camper_v01.svg"),
    children: [
      { label: "전체", value: "캠핑카" },
      { label: "모터홈", value: "캠핑카", detail: "모터홈" },
      { label: "카라반", value: "캠핑카", detail: "카라반" },
      { label: "트레일러", value: "캠핑카", detail: "트레일러" },
    ],
  },
  {
    value: "건설기계",
    label: "건설기계",
    icon: categoryIcon("category_construction_v01.svg"),
    children: [{ label: "전체", value: "건설기계" }],
  },
  {
    value: "자재운반장비",
    label: "자재운반장비",
    icon: categoryIcon("category_material_handling_v01.svg"),
    children: [{ label: "전체", value: "자재운반장비" }],
  },
  {
    value: "부품 · 용품",
    label: "부품/용품",
    icon: categoryIcon("category_parts_v01.svg"),
    children: [{ label: "전체", value: "부품 · 용품" }],
  },
];

// 하위가 있는 그룹(중고차 · 테마별 중고차 · 캠핑카)은 같은 방식(2026-10-11 「중고차 등 모두 같은 방식」): 동그란 카테고리 줄에서 누르면 그 자리에 하위 칩 줄이 나온다.
export function bbmGroupHasRail(value: string) {
  const group = bbmCategoryGroups.find((item) => item.value === value);
  return Boolean(group && value !== "전체" && value !== "트럭 · 특장" && group.children.length > 1);
}
export function bbmGroupLabel(value: string) {
  return bbmCategoryGroups.find((item) => item.value === value)?.label ?? value;
}
export function BbmGroupRail({ groupValue, onChoose }: { groupValue: string; onChoose: (label: string, detail?: string) => void }) {
  const group = bbmCategoryGroups.find((item) => item.value === groupValue);
  if (!group) return null;
  return (
    <section className="bbm-theme-rail" aria-label={`${group.label} 하위 카테고리`}>
      {group.children.map((child) => <button key={`${child.value}-${child.detail ?? child.label}`} type="button" onClick={() => onChoose(child.value, child.detail)}>{child.label}</button>)}
    </section>
  );
}

function categoryGroupForSelection(selected: string) {
  // 자기 값이 같은 그룹을 먼저 찾는다(전체차량 그룹의 알약에는 다른 카테고리 값도 들어 있다)
  return bbmCategoryGroups.find((group) => group.value === selected)
    ?? bbmCategoryGroups.find((group) => group.value !== "전체" && group.children.some((child) => child.value === selected))
    ?? bbmCategoryGroups[0];
}

// 첫 화면 유형 줄은 이미 전체차량 상태라 「전체차량」을 빼고(includeAll 아님), 카테고리 시트에서만 맨 앞에 보인다
function BbmCategoryIconRow({ activeValue, onActivate, includeAll = false, counts }: { activeValue: string; onActivate: (value: string) => void; includeAll?: boolean; counts?: Readonly<Record<string, number>> }) {
  return (
    <ul className="bbm-category-menu__list" role="list">
      {bbmCategoryGroups.filter((group) => includeAll || group.value !== "전체").map((group) => {
        const isActiveGroup = group.value === activeValue;
        const count = counts?.[group.value];
        return (
          <li key={group.value} className="bbm-category-menu__item">
            <button type="button" className="bbm-category-menu__button" data-category-value={group.value} data-active-group={isActiveGroup ? "true" : undefined} onClick={() => onActivate(group.value)}>
              <span className="bbm-category-menu__icon-box is-category-icon"><img src={asset(group.icon)} alt="" aria-hidden="true" draggable={false} /></span>
              <span className="bbm-category-menu__copy">
                <span className="bbm-category-menu__label">{group.label}</span>
                {count !== undefined ? <span className="bbm-category-menu__count" aria-hidden="true">{count.toLocaleString("ko-KR")}대</span> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BbmCategoryChildPills({ group, selected, selectedChild, onChoose }: { group: BbmCategoryGroup; selected?: string; selectedChild?: string | null; onChoose: (value: string, detail?: string) => void }) {
  return (
    <div className="bbm-category-child-pills" role="group" aria-label={`${group.label} 하위 카테고리`}>
      {group.children.map((child) => {
        const isSelected = child.detail ? selected === child.value && selectedChild === child.detail : selected === child.value && !selectedChild;
        return <button key={`${child.value}-${child.detail ?? child.label}`} type="button" className={isSelected ? "is-selected" : ""} aria-pressed={isSelected} onClick={() => onChoose(child.value, child.detail)}>{child.label}</button>;
      })}
    </div>
  );
}

type ImageGuideFamily = "body" | "gclass" | "heavy";

const imageGuideItems: Record<ImageGuideFamily, Array<[value: string, image: string, label?: string]>> = {
  body: [
    ["중고차", "bbm/generated/quickfilter-v01/car_body_sedan_v01.png", "세단"],
    ["중고차", "bbm/generated/quickfilter-v01/car_body_hatchback_v01.png", "해치백"],
    ["중고차", "bbm/generated/quickfilter-v01/car_body_suv_v01.png", "SUV"],
    ["중고차", "bbm/generated/quickfilter-v01/car_body_coupe_v01.png", "쿠페"],
  ],
  gclass: [
    ["중고차", "bbm/generated/quickfilter-v01/car_mercedes_gclass_w460_v01.png", "G-클래스 W460"],
    ["중고차", "bbm/generated/quickfilter-v01/car_mercedes_gclass_w463_v01.png", "G-클래스 W463"],
    ["중고차", "bbm/generated/quickfilter-v01/car_mercedes_gclass_w465_v01.png", "G-클래스 최신형"],
  ],
  heavy: [
    ["건설기계", "bbm/generated/quickfilter-v01/heavy_excavator_v01.png", "굴착기"],
    ["건설기계", "bbm/generated/quickfilter-v01/heavy_wheel_loader_v01.png", "휠로더"],
    ["건설기계", "bbm/generated/quickfilter-v01/heavy_forklift_v02.png", "지게차"],
  ],
};

function getImageGuideFamily(): ImageGuideFamily | null {
  const value = new URLSearchParams(window.location.search).get("imageguide");
  return value === "body" || value === "gclass" || value === "heavy" ? value : null;
}

export function BbmCategoryMenu({ onChoose, onOpenGroup, counts }: { onChoose: (label: string, detail?: string) => void; onOpenGroup?: (value: string) => void; counts?: Readonly<Record<string, number>> }) {
  const imageGuideFamily = getImageGuideFamily();
  const items = imageGuideFamily ? imageGuideItems[imageGuideFamily] : bbmCategoryItems;
  const [activeValue, setActiveValue] = useState("중고차");
  if (!imageGuideFamily) {
    const activeGroup = bbmCategoryGroups.find((group) => group.value === activeValue) ?? bbmCategoryGroups[1];
    const entersNextDepthDirectly = (group: BbmCategoryGroup) => group.value === "트럭 · 특장" || group.children.length === 1 || (Boolean(onOpenGroup) && bbmGroupHasRail(group.value));
    const activateGroup = (value: string) => {
      setActiveValue(value);
      const nextGroup = bbmCategoryGroups.find((group) => group.value === value);
      if (!nextGroup || !entersNextDepthDirectly(nextGroup)) return;
      if (onOpenGroup && bbmGroupHasRail(nextGroup.value)) { onOpenGroup(nextGroup.value); return; }
      const onlyChild = nextGroup.children.length === 1 ? nextGroup.children[0] : undefined;
      // 중고차는 브랜드, 트럭/특장은 형식 이미지, 단일 "전체" 카테고리는 각 전용 퀵필터로 바로 진입한다.
      onChoose(onlyChild?.value ?? value, onlyChild?.detail);
    };
    return (
      <section className={`bbm-category-menu is-hierarchical${counts ? " has-listing-counts" : ""}`} aria-label="차량 카테고리">
        <div className="bbm-category-labeled-row is-type-row is-titleless">
          <div className="bbm-category-labeled-content"><BbmCategoryIconRow activeValue={activeGroup.value} onActivate={activateGroup} counts={counts} /></div>
        </div>
        {entersNextDepthDirectly(activeGroup) ? null : (
          <div className="bbm-category-labeled-row is-detail-row is-titleless">
            <div className="bbm-category-labeled-content"><BbmCategoryChildPills group={activeGroup} onChoose={onChoose} /></div>
          </div>
        )}
      </section>
    );
  }
  return (
    <section className={`bbm-category-menu${imageGuideFamily ? " is-image-guide" : ""}`} aria-label={imageGuideFamily ? "AI 제작 이미지 슬롯 검수" : "차량 유형"} data-image-guide={imageGuideFamily ?? undefined}>
      <ul className="bbm-category-menu__list">
        {items.map(([value, image, label = value]) => (
          <li key={`${value}-${label}`} className="bbm-category-menu__item">
            <button type="button" className="bbm-category-menu__button" onClick={() => onChoose(value)}>
              <span className="bbm-category-menu__icon-box is-photo"><img src={asset(image)} alt="" aria-hidden="true" draggable={false} /></span>
              <span className="bbm-category-menu__label">{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 초톳 카테고리 시트(2026-10-11 「전체차량 · 중고차 ㅡ 하위 알약 · 트럭특장 우측 터치하면 하위 알약」): 한 줄에 카테고리 하나.
// 하위가 있는 줄은 이름이든 오른쪽 화살표든 누르면 그 아래에 하위 알약이 펼쳐지고(2026-10-11 「중고차 터치하면 하위 카테고리가 열려」), 하위가 없는 줄은 누르면 바로 고른다. 여러 줄 동시에 펼침 가능.
function BbmCategoryRows({ selected, selectedChild, onChoose }: { selected: string; selectedChild?: string | null; onChoose: (label: string, detail?: string) => void }) {
  const selectedGroup = categoryGroupForSelection(selected);
  const [open, setOpen] = useState<string[]>(() => (selectedGroup.value !== "전체" && selectedGroup.children.length > 1 ? [selectedGroup.value] : []));
  const toggle = (value: string) => setOpen((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));
  return (
    <section className="bbm-category-picker is-rows" aria-label="차량 카테고리 선택">
      <ul className="bbm-category-rows">
        {bbmCategoryGroups.map((group) => {
          const expandable = group.value !== "전체" && group.children.length > 1;
          const isOpen = expandable && open.includes(group.value);
          const isSelected = group.value === selectedGroup.value;
          return (
            <li key={group.value} className={`bbm-category-row${isOpen ? " is-open" : ""}${isSelected ? " is-selected" : ""}${expandable ? " is-expandable" : ""}`}>
              <div className="bbm-category-row__head">
                <button type="button" className="bbm-category-row__name" aria-pressed={expandable ? undefined : isSelected} aria-expanded={expandable ? isOpen : undefined} onClick={() => (expandable ? toggle(group.value) : onChoose(group.value))}>
                  <span className="bbm-category-row__icon"><img src={asset(group.icon)} alt="" aria-hidden="true" draggable={false} /></span>
                  <span>{group.label}</span>
                </button>
                {expandable ? (
                  <button type="button" className="bbm-category-row__toggle" aria-expanded={isOpen} aria-label={`${group.label} 하위 카테고리 ${isOpen ? "접기" : "펼치기"}`} onClick={() => toggle(group.value)}><i aria-hidden="true" /></button>
                ) : (
                  <span className="bbm-category-row__toggle is-leaf" aria-hidden="true"><i /></span>
                )}
              </div>
              {isOpen ? <BbmCategoryChildPills group={group} selected={selected} selectedChild={selectedChild} onChoose={onChoose} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// QF-121: 초톳 모바일 카테고리 바텀시트처럼 그룹 제목 + 32px 알약 칩으로 선택한다.
// 실사 퀴필터 레일과 바텀시트의 역할을 분리해, 시트에서는 중복 이미지를 나열하지 않는다.
export function BbmCategoryPicker({ selected, selectedChild, onChoose }: { selected: string; selectedChild?: string | null; onChoose: (label: string, detail?: string) => void }) {
  const initialGroup = categoryGroupForSelection(selected);
  const [activeValue, setActiveValue] = useState(initialGroup.value);
  const activeGroup = bbmCategoryGroups.find((group) => group.value === activeValue) ?? initialGroup;
  // 시안(2026-10-10 「시안 만들어봐」, 미리보기 전용): ?catsheet=a 초톳식 평면 · b 아이콘 줄 + 펼친 그룹만. 없으면 기존 화면.
  const proposal = new URLSearchParams(window.location.search).get("catsheet");
  if (proposal !== "b" && proposal !== "old" && proposal !== "flat") {
    return <BbmCategoryRows selected={selected} selectedChild={selectedChild} onChoose={onChoose} />;
  }
  if (proposal === "flat") {
    // 초톳식(기본, 2026-10-11 「카테고리 정리, 초톳 방식이 맞다」): 아이콘 줄 없이 「차량」 알약 한 줄(전체차량이 맨 앞) → 고른 그룹의 하위 알약. 선택 표시는 하나뿐.
    const selectedGroup = categoryGroupForSelection(selected);
    const ordered = bbmCategoryGroups; // 초톳 순서: 전체 차량이 맨 앞(2026-10-11 초톳 앱 캡처 Tất cả xe cộ 첫 알약)
    const subGroup = selectedGroup.value !== "전체" && selectedGroup.children.length > 1 ? selectedGroup : null;
    return (
      <section className="bbm-category-picker is-proposal-a" aria-label="차량 카테고리 선택">
        <div className="bbm-category-picker__group is-first"><strong className="bbm-category-picker__title">차량</strong>
          <div className="bbm-category-child-pills" role="group" aria-label="차량 카테고리">
            {ordered.map((group) => {
              const isSelected = group.value === selectedGroup.value;
              return <button key={group.value} type="button" className={isSelected ? "is-selected" : ""} aria-pressed={isSelected} onClick={() => { setActiveValue(group.value); onChoose(group.value); }}>{group.label}</button>;
            })}
          </div>
        </div>
        {subGroup ? <div className="bbm-category-picker__group"><strong className="bbm-category-picker__title">{subGroup.label}</strong><BbmCategoryChildPills group={subGroup} selected={selected} selectedChild={selectedChild} onChoose={onChoose} /></div> : null}
      </section>
    );
  }
  if (proposal === "b") {
    return (
      <section className="bbm-category-picker is-proposal-b" aria-label="차량 카테고리 선택">
        <div className="bbm-category-picker__icons"><BbmCategoryIconRow includeAll activeValue={activeGroup.value} onActivate={(value) => { setActiveValue(value); const g = bbmCategoryGroups.find((group) => group.value === value); if (g && g.children.length === 1) onChoose(g.children[0].value, g.children[0].detail); }} /></div>
        <div className="bbm-category-picker__group"><strong className="bbm-category-picker__title">{activeGroup.label}</strong><BbmCategoryChildPills group={activeGroup} selected={selected} selectedChild={selectedChild} onChoose={onChoose} /></div>
      </section>
    );
  }
  return (
    <section className="bbm-category-picker" aria-label="차량 카테고리 선택">
      <div className="bbm-category-picker__icons"><BbmCategoryIconRow includeAll activeValue={activeGroup.value} onActivate={setActiveValue} /></div>
      {/* 전체 카테고리를 위로(2026-10-10 「전체가 위로 가야지」): 모든 카테고리 알약 → 펼친 그룹의 하위 알약 순서. 전체차량 그룹은 위 알약이 같은 목록이라 하나만 */}
      {activeGroup.value === "전체" ? null : (
        <div className="bbm-category-picker__group is-all-categories"><strong className="bbm-category-picker__title">전체 카테고리</strong><BbmCategoryChildPills group={bbmCategoryGroups[0]} selected={initialGroup.value} selectedChild={null} onChoose={onChoose} /></div>
      )}
      <div className="bbm-category-picker__group"><strong className="bbm-category-picker__title">{activeGroup.label}</strong><BbmCategoryChildPills group={activeGroup} selected={selected} selectedChild={selectedChild} onChoose={onChoose} /></div>
    </section>
  );
}

// 오토홈 제조사 로고 비교 시안: 카테고리 바텀시트와 같은 1열 가로 슬롯 규격을 쓴다.
export function BbmBrandMenu({ items, selected, renderLogo, onChoose }: { items: Array<{ label: string; key: string; logoName?: string }>; selected: string | null; renderLogo: (name: string) => ReactNode; onChoose: (key: string) => void }) {
  return (
    <section className="bbm-category-menu bbm-brand-menu" aria-label="제조사">
      <ul className="bbm-category-menu__list">
        {items.map((item) => (
          <li key={item.key} className="bbm-category-menu__item">
            <button type="button" className={`bbm-category-menu__button${selected === item.key ? " is-selected" : ""}`} aria-pressed={selected === item.key} onClick={() => onChoose(item.key)}>
              <span className="bbm-category-menu__icon-box is-logo">{renderLogo(item.logoName ?? item.label)}</span>
              <span className="bbm-category-menu__label">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 모바일 목록 제어 줄: 숏폼매물 · 판매자 · 정렬 · 보기 방식
export function BbmMobileOptions<T extends string>({
  videoOnly,
  onToggleVideo,
  sortLabel,
  onSort,
  sellerTabs,
  sellerValue,
  onSellerChange,
  onView,
  viewMode,
  extra,
  groupLabel = "숏폼카와 판매자 유형",
  navigationLabel = "정렬, 숏폼카, 판매자 유형과 보기 방식",
}: {
  videoOnly: boolean;
  onToggleVideo: () => void;
  sortLabel: string;
  onSort: () => void;
  sellerTabs: readonly T[];
  sellerValue: string;
  onSellerChange: (tab: T) => void;
  onView: () => void;
  viewMode: string;
  extra?: ReactNode;
  groupLabel?: string;
  navigationLabel?: string;
}) {
  const viewIcon = viewMode === "갤러리로 보기" ? "view-list-chotot-v02" : "view-grid-chotot-v02";
  return (
    <nav className="bbm-m-options" aria-label={navigationLabel}>
      <div className="bbm-m-filter-tabs" role="group" aria-label={groupLabel}>
        <button type="button" className={`bbm-m-filter-tab${videoOnly ? " is-selected" : ""}`} aria-pressed={videoOnly} onClick={onToggleVideo}>
          <span>숏폼카</span>{videoOnly ? <Cross2Icon className="bbm-m-filter-clear" aria-hidden="true" /> : null}
        </button>
        {sellerTabs.map((tab) => {
          const selected = sellerValue === tab;
          return (
            <button key={tab} type="button" className={`bbm-m-filter-tab${selected ? " is-selected" : ""}`} aria-pressed={selected} onClick={() => onSellerChange(tab)}>
              <span>{tab}</span>{selected ? <Cross2Icon className="bbm-m-filter-clear" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      {extra}
      <button type="button" className="bbm-m-sort" onClick={onSort}><span>{sortLabel}</span><img src={bbmIcon("toolbar-sort-chevron")} alt="" aria-hidden="true" /></button>
      <button type="button" className="bbm-m-view" aria-label="보기 방식 선택" onClick={onView}><img src={bbmIcon(viewIcon)} alt="" aria-hidden="true" /></button>
    </nav>
  );
}

// ── 목록 탭 전체 · 개인 · 딜러 · 브랜드 + 목록형 아이콘
export function BbmSellerTabs<T extends string>({ tabs, value, onChange, onBrand }: { tabs: readonly T[]; value: T; onChange: (tab: T) => void; onBrand: () => void }) {
  return (
    <div className="bbm-seller-tabs" role="tablist" aria-label="판매자 유형">
      {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={value === tab} className={value === tab ? "is-selected" : ""} onClick={() => onChange(tab)}>{tab}</button>)}
      <button type="button" role="tab" aria-selected={false} onClick={onBrand}>브랜드</button>
    </div>
  );
}

// 카드 제목 축약(2026-10-08): 긴 제조사명은 줄이고(만(MAN) → MAN 등, 필터 목록은 정식 이름 그대로),
// 등급 앞부분이 제목과 겹치면(A클래스 + A-클래스 W177) 빼고, 「6세대 W206」처럼 세대 번호와 코드가 겹치면 코드만 남긴다
const titleMakerShort: Record<string, string> = { "만(MAN)": "MAN", "다프(DAF)": "DAF", 미쓰비시로지스넥스트: "미쓰비시", 현대머티리얼핸들링: "현대" };
const squash = (text: string) => text.replace(/[-\s]/g, "");
function cardTitleText(car: Car) {
  const maker = Object.keys(titleMakerShort).find((name) => car.title.startsWith(`${name} `));
  const title = maker ? `${titleMakerShort[maker]}${car.title.slice(maker.length)}` : car.title;
  // 제목에 이미 있는 영문·숫자 낱말(3자 이상, 하이픈·띄어쓰기 무시)은 등급에서 뺀다: A-클래스, C220d (「클래스 A」의 「클래스」 같은 한글 낱말은 유지)
  const words = (car.trim ?? "").split(" ").filter((word) => word && !(squash(word).length >= 3 && /[A-Za-z0-9]/.test(word) && squash(title).includes(squash(word))));
  const trim = words.join(" ").replace(/\d+세대 (?=[A-Z]\d)/, "");
  return trim ? `${title} ${trim}` : title;
}

// ── 매물 카드(원본 car-list-result-card). variant pc: 사진 160, 마력 포함 / mobile 목록형: 초톳 기준 사진 120×120, 마력 없음
// 피드 사양 줄 아이콘(노션 「N_독일_오토스카우트 24」 02_승용_매물리스트 · 차량 필터 원본, 2026-10-10 「메타정보에 아이콘 배치」)
const specIconFiles = { motorcycle: "motorcycle", year: "year-calendar", mileage: "mileage-road", fuelGasoline: "fuel-gasoline", fuelDiesel: "fuel-diesel", fuelElectric: "fuel-electric", fuelHybrid: "fuel-hybrid", fuelLpg: "fuel-lpg", fuelCng: "fuel-cng", fuelOther: "fuel-other", power: "power", axle: "axle", displacement: "engine-displacement", berth: "sleeping-berth", seats: "seats", hours: "usage-hours" } as const;
const specIconOf = (item: string, bikeGenre = false): keyof typeof specIconFiles | null => {
  if (bikeGenre && /^(네이키드|스쿠터|스포츠|멀티퍼포즈|크루저|클래식|언더본|투어러|오프로드|전기|삼륜|ATV|기타)$/.test(item)) return "motorcycle";
  if (/^\d{2}년\d{2}월(\(\d{2}년형\))?$/.test(item) || /^(19|20)\d{2}$/.test(item)) return "year";
  if (/km$/.test(item)) return "mileage";
  // 연료는 종류별 아이콘(노션 「보정된 폭스바겐 독일 연료」 01 가솔린 · 02 디젤 · 03 전기 · 04 하이브리드(가솔린/전기) · 06 LPG · 08 CNG · 09 기타 연료, 2026-10-10)
  if (/^(가솔린\+전기|가솔린 하이브리드|플러그인|하이브리드)/.test(item)) return "fuelHybrid";
  if (/^디젤/.test(item)) return "fuelDiesel";
  if (/^가솔린$/.test(item)) return "fuelGasoline";
  if (/^전기$/.test(item)) return "fuelElectric";
  if (/^LPG$/.test(item)) return "fuelLpg";
  if (/^CNG$/.test(item)) return "fuelCng";
  if (/^(수소|기타)/.test(item)) return "fuelOther";
  if (/마력$/.test(item)) return "power";
  if (/^\d축$/.test(item)) return "axle";
  if (/^[\d,]+cc$/.test(item)) return "displacement";
  if (/^취침 \d+명$/.test(item)) return "berth";
  if (/^승차 \d+명$/.test(item)) return "seats";
  if (/^[\d,]+시간$/.test(item)) return "hours";
  return null;
};
// 아이콘이 하나라도 있는 줄은 아이콘이 항목 구분을 맡고 가운데 점을 쓰지 않는다(없는 줄은 가운데 점 유지)
function renderFeedSpec(text: string, forceIcons = false, bikeGenre = false) {
  const items = text.split(" · ");
  // 2026-10-10 「아이콘 빼자, 복잡하다」: 기본은 아이콘 없는 가운데 점 사양 줄. 주소 끝 &specicon=on 이면 아이콘(비교용)
  // 2026-10-18 PC 바이크 목록은 가독성을 위해 아이콘 없이 가운데 점으로 항목을 구분한다.
  const iconsOff = !forceIcons && new URLSearchParams(window.location.search).get("specicon") !== "on";
  const iconOf = (item: string) => iconsOff ? null : specIconOf(item, bikeGenre);
  const hasIcon = items.some((item) => iconOf(item));
  return items.map((item, index) => {
    const icon = iconOf(item);
    return (
      <span key={index} className="bbm-card-spec-item">
        {index && !hasIcon ? <span className="bbm-card-spec-dot" aria-hidden="true" /> : null}
        {icon ? <i className="bbm-card-spec-icon" aria-hidden="true" style={{ ["--spec-icon" as string]: `url(${asset(`bbm/meta-icons/${specIconFiles[icon]}.svg`)})` }} /> : null}
        <span className="bbm-card-spec-text">{item}</span>
      </span>
    );
  });
}

// 피드 보기 사진 넘기기(레딧식): 가로 스와이프(scroll-snap) + 아래 가운데 점 알약(현재 점 흰색, 가장자리 점은 작게) + 오른쪽 위 「현재/전체」 개수
// Drive 공개 링크(내부 테스트용)는 동시에 많이 부르면 가끔 막히므로 실패한 사진은 1~2번 다시 부른다
const retryExternalPhoto = (event: SyntheticEvent<HTMLImageElement>) => {
  const img = event.currentTarget;
  const tries = Number(img.dataset.retry ?? "0");
  if (!/^https?:/.test(img.src) || img.src.startsWith(window.location.origin) || tries >= 2) return;
  img.dataset.retry = String(tries + 1);
  const base = img.src.split("#")[0];
  window.setTimeout(() => { img.src = `${base}${base.includes("?") ? "&" : "?"}r=${tries + 1}`; }, 700 * (tries + 1));
};
function FeedPhotoCarousel({ photos, alt, fit }: { photos: string[]; alt: string; fit: "cover" | "contain" }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const [index, setIndex] = useState(0);
  // 레딧처럼 사진 개수는 넘길 때만 잠깐 보이고 1.5초 뒤 저절로 사라진다(2026-10-10)
  const [countVisible, setCountVisible] = useState(false);
  const countTimer = useRef(0);
  const flashCount = () => {
    setCountVisible(true);
    window.clearTimeout(countTimer.current);
    countTimer.current = window.setTimeout(() => setCountVisible(false), 1500);
  };
  // 스크롤 버벅임 완화(2026-10-10): 첫 사진만 먼저 그리고, 나머지 사진은 카드가 화면 근처에 온 뒤에야 붙인다(처음부터 수십 장을 한꺼번에 디코딩하지 않음)
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const node = wrapRef.current;
    if (!node || armed) return;
    if (typeof IntersectionObserver === "undefined") { setArmed(true); return; }
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { setArmed(true); observer.disconnect(); } }, { rootMargin: "120px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [armed]);
  useEffect(() => () => { cancelAnimationFrame(frameRef.current); window.clearTimeout(countTimer.current); }, []);
  // 스크롤 이벤트마다 계산하지 않고 한 프레임에 한 번만 현재 장 번호를 갱신한다
  const onScroll = () => {
    if (trackRef.current && trackRef.current.scrollLeft > 1) flashCount();
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const track = trackRef.current;
      if (!track || !track.clientWidth) return;
      setIndex(Math.max(0, Math.min(photos.length - 1, Math.round(track.scrollLeft / track.clientWidth))));
    });
  };
  // 마우스 끌기(2026-10-12 「피드형에서 레딧처럼 사진 좌우 제스처 안 되고」): 터치는 브라우저가 알아서 넘기지만 마우스는 끌어도 안 넘어가서,
  // 마우스로 끌면 사진 줄이 따라오고 놓으면 가까운 사진에 붙는다. 터치·펜은 그대로 둔다.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !trackRef.current) return;
    drag.current = { x: event.clientX, left: trackRef.current.scrollLeft, moved: false };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const state = drag.current;
    if (!track || !state) return;
    const dx = event.clientX - state.x;
    if (!state.moved && Math.abs(dx) < 4) return;
    if (!state.moved) { state.moved = true; track.style.scrollSnapType = "none"; track.setPointerCapture(event.pointerId); }
    track.scrollLeft = state.left - dx;
  };
  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const state = drag.current;
    drag.current = null;
    if (!track || !state?.moved) return;
    if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    const width = track.clientWidth || 1;
    const dx = event.clientX - state.x;
    const from = Math.round(state.left / width);
    const target = Math.max(0, Math.min(photos.length - 1, Math.abs(dx) > width * 0.15 ? from + (dx < 0 ? 1 : -1) : from));
    track.style.scrollSnapType = "";
    track.scrollTo({ left: target * width, behavior: "smooth" });
    // 끌고 난 뒤 곧바로 오는 클릭이 상세로 열리지 않게 한 번 막는다
    const block = (e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); };
    track.addEventListener("click", block, { capture: true, once: true });
    window.setTimeout(() => track.removeEventListener("click", block, true), 0);
  };
  // 점은 최대 7개까지만 보이고, 현재 점 둘레로 창을 옮긴다(레딧과 같은 방식)
  // 2026-10-12 「5개로 줄여서」: 레딧(약 4개)·에어비앤비(약 5개)처럼 최대 5개. 뒤에 사진이 더 있는 쪽 끝 점만 작게(끝 3px · 그 안쪽 4px)
  const dotMax = 5;
  const start = Math.max(0, Math.min(index - 2, photos.length - dotMax));
  const dots = photos.map((_, i) => i).slice(start, start + dotMax);
  const moreBefore = start > 0;
  const moreAfter = start + dotMax < photos.length;
  return (
    <div className="bbm-feed-carousel-wrap" ref={wrapRef}>
      <div className="bbm-feed-carousel" ref={trackRef} onScroll={onScroll} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={(event) => { if (trackRef.current && trackRef.current.scrollLeft % trackRef.current.clientWidth) event.stopPropagation(); }}>
        {photos.map((src, i) => armed || i === 0
          ? <img key={src + i} className={fit === "contain" ? "is-catalog" : ""} src={asset(src)} alt={i === 0 ? alt : `${alt} 사진 ${i + 1}`} draggable={false} decoding="async" onError={retryExternalPhoto} />
          : <span key={src + i} className="bbm-feed-slide-empty" aria-hidden="true" />)}
      </div>
      <span className={`bbm-feed-count${countVisible ? " is-visible" : ""}`} aria-label={`사진 ${photos.length}장 중 ${index + 1}번째`}>{index + 1}/{photos.length}</span>
      <div className="bbm-feed-dots" aria-hidden="true">
        {dots.map((i) => <i key={i} className={`${i === index ? "is-on" : ""}${(moreBefore && i === start) || (moreAfter && i === start + dotMax - 1) ? " is-edge" : (moreBefore && i === start + 1) || (moreAfter && i === start + dotMax - 2) ? " is-near" : ""}`.trim()} />)}
      </div>
    </div>
  );
}

export function BbmResultCard({ car, variant, featured = false, detailSummary = false, detailPower, detailBodyType, liked, onToggleLike, onOpen, onChat, onCall, feedPhotos, eagerPhoto = true, locationDong, detailLocation }: { car: Car; eagerPhoto?: boolean; locationDong?: string; detailLocation?: { dealer?: string; shop?: string }; variant: "pc" | "mobile"; featured?: boolean; detailSummary?: boolean; detailPower?: string; detailBodyType?: string; feedPhotos?: string[]; liked: boolean; onToggleLike: () => void; onOpen: () => void; onChat: () => void; onCall?: () => void }) {
  const { locale } = useListingLocale();
  const seller = sellerLabel(car);
  const { viewed, markViewed } = useViewedListing(car.id);
  const openListing = () => { if (!detailSummary) markViewed(); onOpen(); };
  // 목록 썸네일은 정규화 사본(럭셔리카와 같은 규칙)을 쓰고, 피드 대표 사진·그림(contain)은 원본 그대로
  // PC 승용 카드는 원본 가로 사진을 쓴다. 트럭 PC는 2026-10-19 모바일 우선 시안부터
  // Chợ Tốt처럼 정사각 썸네일을 쓰되, 차량 전체가 안전 영역에 들어간 정규화 사본으로 잘림을 막는다.
  const pcPhoto = variant === "pc";
  const listPhoto = featured || car.imageAspectRatio || (pcPhoto && !car.truck) || car.imageFit === "contain" ? undefined : car.listThumb ?? normalizedListThumb(car.image);
  const listCrop = pcPhoto || car.imageAspectRatio ? undefined : car.listCrop;
  // 중고차(승용)는 「시도 구군 · 단지」, 그 밖의 카테고리(트럭·바이크·건설기계·캠핑카 등)는 「시도 구군」까지만(2026-10-08)
  const isPassenger = !(car.truck || car.bike || car.heavy || car.virtualCategory);
  // 중고차는 개인·딜러 모두 「시도 구군 · 단지」(2026-10-08 「중고차 매물은 지역에 단지 붙이고」)
  // 럭셔리카 가상 매물은 데이터에 정한 단지를 그대로(지역별 기본 단지로 바꾸지 않음), 표기 축약 규칙만 적용
  const listPlace = car.luxuryCategory || car.seoulAutoGallery || car.realDealer || car.oldCar || car.supercarSheet || car.jdm
    ? [placeSidoGugun(car.place.split(" · ")[0]), ...car.place.split(" · ").slice(1)].join(" · ").replaceAll("자동차매매단지", "단지").replaceAll("매매단지", "단지")
    : car.bike ? car.place.split(" · ")[0].trim().split(/\s+/).slice(0, 3).join(" ")
    : car.truck && car.place.includes(" · ")
      ? [placeSidoGugun(car.place.split(" · ")[0]), ...car.place.split(" · ").slice(1)].join(" · ").replaceAll("자동차매매단지", "단지").replaceAll("매매단지", "단지")
      : !isPassenger
        // 바이크·건설기계·캠핑카·자재운반장비·부품 딜러도 KB 마스터의 실제 단지를 붙인다(2026-10-10 「지역 매매단지 다 추가」). 개인은 지역만
        ? truckPlaceV09(placeSidoGugun(car.place.split(" · ")[0]), car.sellerType === "개인" ? "개인" : "딜러", car.id).split(" · ").map((part, index) => index ? part.replaceAll("자동차매매단지", "단지").replaceAll("매매단지", "단지") : part).join(" · ")
        : displayListPlace(car.place, "딜러");
  const badges = bbmCardBadges(car);
  // dev 원본처럼 스펙 항목을 " · "(공백+가운데점+공백) 텍스트로 잇는다(JOB-8). 한 줄 넘치면 말줄임
  // 모바일 목록형 트럭은 적재를 뺀다(2026-10-10 「적재는 빼는게 어떨까, 목록형에서」): 2행에 톤수가 이미 있다. 피드·PC·트레일러는 그대로
  // 올드카 피드형은 메타정보 맨 끝에 세대(코드네임)를 붙인다(2026-10-12). 값은 old-car-generation-v01.ts
  const oldCarGen = featured && car.oldCar ? oldCarGeneration[car.oldCar.number] : undefined;
  const specBase = car.truck && !car.truck.trailer && !featured && variant !== "pc"
    ? bbmCardSpec(car, false).split(" · ").filter((part) => !/^적재 [\d.]+톤$/.test(part)).join(" · ")
    : bbmCardSpec(car, variant === "pc");
  // 피드형은 승용·지시값 매물도 연료 뒤에 마력을 붙인다(트럭은 이미 있고, 바이크·건설기계·캠핑카는 해당 없음). 올드카 세대는 그 뒤 맨 끝
  const isPassengerCar = !(car.truck || car.bike || car.heavy || car.virtualCategory);
  const withFeedPower = featured && isPassengerCar && !car.deutschSource && !specBase.includes("마력") ? `${specBase} · ${bbmSampleHorsepower(car.id)}` : specBase;
  const withDetailPower = detailSummary && detailPower && !withFeedPower.includes("마력") ? `${withFeedPower} · ${detailPower}` : withFeedPower;
  const withDetailBodyType = detailSummary && detailBodyType ? `${withDetailPower} · ${detailBodyType}` : withDetailPower;
  const specText = oldCarGen ? `${withDetailBodyType} · ${oldCarGen}` : withDetailBodyType;
  // 캠핑카 모터홈은 「승차 N인 · 취침 N인」(카라반·트레일러는 한 줄에 들어가 나누지 않음, 2026-10-08), 트럭은 「적재 · 마력 · 차축」이 한 줄에 다 안 들어가 둘째 줄로 내린다(2026-10-08)
  // 피드는 목록과 달리 메타정보를 한 줄로(2026-10-10 「피드에서는 목록과 틀리게 메타정보 한줄로」), 넘치면 말줄임
  // 2026-10-19 「메타정보 한줄로」: PC 목록 카드는 트럭(마력 · 적재 · 차축) · 모터홈(승차 · 취침)도 둘째 줄로 내리지 않고 한 줄로 잇는다(넘치면 말줄임).
  const seatSplit = featured || variant === "pc" ? -1 : car.virtualCategory?.category === "캠핑카" ? specText.search(/ · 승차 /) : car.truck && !car.truck.trailer ? specText.search(/ · (적재 [\d.]+톤|\d+인승|[\d.]+(㎘|㎥|m) · |\d+마력)/) : -1;
  const specMain = seatSplit > 0 ? specText.slice(0, seatSplit) : specText;
  const specCapacity = seatSplit > 0 ? specText.slice(seatSplit + 3) : "";
  // 2026-10-19 「트럭 마력이 위로 올라가」: PC 트럭도 모바일과 같이 연식·주행·연료 줄 다음에 마력 · 적재 · 차축 줄을 둔다
  // (2026-10-18 PC만 마력 줄을 먼저 두던 순서를 되돌림).
  const prioritizeTruckCapacity = false;
  const [locationBase, ...locationSecondaryParts] = listPlace.split(" · ");
  const locationMain = locationDong ? `${locationBase} ${locationDong}` : locationBase; // 상세 상단만 동까지(2026-10-14)
  const priceMatch = car.price.match(/^(월\s*)?(.+?)\s*(만원)$/);
  const wonPrice = priceMatch ? Number(priceMatch[2].replace(/,/g, "")) * 10000 : null;
  const localPrice = wonPrice === null ? null : formatLocalListingPrice(wonPrice, locale);
  const originalWonPrice = wonPrice === null ? null : `₩${wonPrice.toLocaleString("en-US")}`;
  const monthlyPrefix = priceMatch?.[1] ? `${translateListingText(priceMatch[1].trim(), locale)} ` : "";
  // 모든 카테고리가 차명을 붙여 한 제목으로(최대 2줄). 중고차도 「제조사 모델 세부모델」을 끊지 않고 잇는다(2026-10-08 「중고차도 차명 끊지 말고 연결」)
  const title = <strong className="bbm-card-title"><span className="bbm-card-model is-joined">{cardTitleText(car)}</span></strong>;
  const headlinePosition = getHeadlinePosition();
  const headlineTone = car.uiTest ? getHeadlineTone() : "default";
  const headline = car.uiTest ? <strong className={`bbm-card-headline is-${headlinePosition}${headlineTone === "blue" ? " is-blue" : ""}`}>{car.uiTest.headline}</strong> : null;
  const alt = car.uiTest?.fullTitle ?? `${car.title} ${car.trim}`.trim();
  const squareOriginalPhoto = !!car.imageAspectRatio && !featured;
  const photoStyle = car.imageAspectRatio && !squareOriginalPhoto ? { height: "auto", aspectRatio: car.imageAspectRatio, alignSelf: "flex-start" } : undefined;
  const photoCount = car.photoList?.length || car.photos;
  const timeFooter = <div className="bbm-card-media-footer" aria-hidden="true"><span className="bbm-card-time" title={car.posted}>{thumbnailPostedText(car.posted)}</span>{!featured && photoCount > 0 ? <span className="bbm-card-count">{photoCount}<img src={bbmIcon("card-photo-count")} alt="" /></span> : null}</div>;
  const photo = featured && car.image && feedPhotos && feedPhotos.length > 1 ? (
    <div className="bbm-card-photo is-carousel" style={photoStyle}>
      <FeedPhotoCarousel photos={feedPhotos} alt={alt} fit={car.imageAspectRatio || car.imageFit === "contain" ? "contain" : "cover"} />
      {timeFooter}
    </div>
  ) : (
    <div className={`bbm-card-photo${car.image ? "" : " is-empty"}`} style={photoStyle}>
      {car.image && (squareOriginalPhoto || listCrop && listCrop[0] === 100 && !listPhoto) ? <img className={`bbm-card-photo-fill${squareOriginalPhoto ? " is-square-fill" : ""}`} src={asset(car.image)} alt="" aria-hidden="true" draggable={false} loading={eagerPhoto ? "eager" : "lazy"} decoding="async" /> : null}
      {car.image ? <img className={squareOriginalPhoto ? "is-square-original" : car.imageFit === "contain" ? "is-catalog" : ""} src={asset(listPhoto ?? car.image)} alt={car.uiTest?.fullTitle ?? `${car.title} ${car.trim}`.trim()} draggable={false} loading={eagerPhoto ? "eager" : "lazy"} decoding="async" style={listCrop && !listPhoto ? { position: "absolute", width: `${listCrop[0]}%`, height: `${listCrop[1]}%`, left: `${listCrop[2]}%`, top: `${listCrop[3]}%`, objectFit: "fill" } : { objectFit: car.imageAspectRatio ? "contain" : undefined, objectPosition: listPhoto ? "center center" : car.imagePosition ?? "center center" }} /> : null}
      {timeFooter}
    </div>
  );
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openListing(); }
  };
  const wishButton = (
    <button type="button" className={`bbm-card-wish${liked ? " is-liked" : ""}`} aria-label={`${car.title} ${liked ? "찜 해제" : "찜"}`} aria-pressed={liked} onClick={(event) => { event.stopPropagation(); onToggleLike(); }}>
      {liked ? <span className="bbm-card-wish-on" style={{ WebkitMaskImage: `url("${bbmIcon("card-wish-off")}")`, maskImage: `url("${bbmIcon("card-wish-off")}")` }} aria-hidden="true" /> : <img src={bbmIcon("card-wish-off")} alt="" aria-hidden="true" />}
    </button>
  );
  const titleSlot = detailSummary ? <div className="bbm-card-detail-title-row">{title}{wishButton}</div> : title;
  const sellerRow = (
    <div className={`bbm-card-meta-row${variant === "mobile" ? " bbm-card-mobile-footer" : ""}`}>
      <div className="bbm-card-seller">
        <img className="bbm-card-seller-logo" src={asset(featured ? sellerRealPhoto(car) : sellerAvatar(car))} alt="" draggable={false} />
        <div className="bbm-card-seller-text"><strong>{seller}{!featured && car.luxuryCategory?.certified ? <img className="bbm-card-verified" src={asset("bbm/verified-dealer-wavy-chotot-v01.svg")} alt="인증딜러" draggable={false} /> : null}</strong></div>
      </div>
      <div className="bbm-card-actions">
        {/* 피드 보기 전용(테스트 서버 car-list-feed-card__seller-action): 전화 · 채팅 · 찜 20, 간격 24. 다른 보기에서는 CSS로 숨김 */}
        {featured ? <>
          <button type="button" className="bbm-card-feed-action" aria-label="전화하기" onClick={(event) => { event.stopPropagation(); onCall?.(); }}><img src={bbmIcon("card-phone")} alt="" aria-hidden="true" /></button>
          <button type="button" className="bbm-card-feed-action" aria-label="채팅" onClick={(event) => { event.stopPropagation(); onChat(); }}><img src={bbmIcon("card-chat")} alt="" aria-hidden="true" /></button>
        </> : null}
        {wishButton}
      </div>
    </div>
  );
  return (
    <article className={`bbm-result-card is-${variant}${viewed && !detailSummary ? " is-viewed" : ""}${featured ? " is-feed-featured" : ""}${detailSummary ? " is-detail-summary" : ""}${badges.length ? " has-badges" : " has-no-badges"}${car.uiTest ? ` is-ui-test headline-${headlinePosition}` : ""}`} role="link" tabIndex={0} aria-label={`${car.uiTest?.fullTitle ?? `${car.title} ${car.trim}`.trim()} 상세 보기`} onClick={openListing} onKeyDown={onKeyDown}>
      {headlinePosition === "top" ? headline : null}
      <div className="bbm-card-main">
        {/* 사진이 없는 매물은 원본처럼 빈 회색 칸(car-list-result-card__image 배경 #EBEBEB) */}
        {headlinePosition === "photo-top" ? <div className="bbm-card-photo-column">{headline}{photo}</div> : photo}
        <div className="bbm-card-content">
          <div className="bbm-card-text">
            {titleSlot}
            {car.bike?.listingTitle ? <span className="bbm-card-listing-title">{car.bike.listingTitle}</span> : null}
            {headlinePosition === "after-model" ? headline : null}
            {prioritizeTruckCapacity ? <span className="bbm-card-spec is-capacity is-priority">{specCapacity}</span> : null}
            <span className={`bbm-card-spec${prioritizeTruckCapacity ? " is-secondary" : ""}${car.adDescription ? " is-ad-description" : ""}`}>{car.adDescription ?? (featured ? renderFeedSpec(specMain) : specMain)}{car.adDescription || (variant === "pc" && Boolean(car.bike)) ? null : <span className="bbm-card-spec-seller"> · {seller}</span>}</span>
            {!prioritizeTruckCapacity && !car.adDescription && specCapacity ? <span className="bbm-card-spec is-capacity">{specCapacity}</span> : null}
            <div className="bbm-card-price-badges">
              <span className="bbm-card-price-pair">
                <strong className="bbm-card-price">{localPrice ? <span>{monthlyPrefix}{localPrice}</span> : <><span>{priceMatch?.[1] ?? ""}{priceMatch?.[2] ?? car.price}</span>{priceMatch ? <span className="bbm-card-price-unit">만원</span> : null}</>}</strong>
                {localPrice && originalWonPrice ? <span className="bbm-card-origin-price" title={localPriceDisclosure(locale)} aria-label={`${originalWonPrice}. ${localPriceDisclosure(locale)}`}>≈ {originalWonPrice}</span> : null}
              </span>
              {badges.length ? <div className="bbm-card-badges">{badges.map((badge) => <span key={badge}>{badge}</span>)}</div> : null}
            </div>
          </div>
          <div className="bbm-card-meta">
            <div className="bbm-card-location"><img src={bbmIcon("card-location")} alt="" aria-hidden="true" /><span className="bbm-card-location-text">{detailLocation ? <>
              <span className="bbm-card-location-row is-first"><span>{locationMain}</span>{locationSecondaryParts[0] ? <span className="bbm-card-location-part is-complex">{locationSecondaryParts[0]}</span> : null}</span>
              {detailLocation.dealer || detailLocation.shop ? <span className="bbm-card-location-row">{[detailLocation.dealer, detailLocation.shop].filter(Boolean).map((part) => <span key={part} className="bbm-card-location-part">{part}</span>)}</span> : null}
            </> : <><span>{locationMain}</span>{locationSecondaryParts.length ? <span className="bbm-card-location-secondary">{locationSecondaryParts.map((part, index) => <span key={`${part}-${index}`} className="bbm-card-location-part">{part}</span>)}</span> : null}</>}</span></div>
            {/* JOB-8: 모바일도 초톳처럼 판매자 줄을 지역 바로 아래(오른쪽 글 칸 안)에 둔다 */}
            {detailSummary ? null : sellerRow}
          </div>
        </div>
      </div>
    </article>
  );
}

export function BbmOneLineCard({ car, liked, onToggleLike, onOpen }: { car: Car; liked: boolean; onToggleLike: () => void; onOpen: () => void }) {
  // 연식은 테스트 서버처럼 「15/07(16)」(등록 월을 모르면 「18/00(18)」), 제목은 카드와 같은 차명
  const year = textViewYear(car, bbmCardSpec(car, true));
  const price = car.price.match(/[\d,]+/)?.[0] ?? "상담";
  return (
    <article className="bbm-one-line-card" role="link" tabIndex={0} aria-label={`${car.title} 상세 보기`} onClick={onOpen} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); } }}>
      <strong>{cardTitleText(car)}</strong>
      <span>{year}</span>
      <b>{price}</b>
      <button type="button" aria-label={`${car.title} ${liked ? "찜 해제" : "찜"}`} aria-pressed={liked} onClick={(event) => { event.stopPropagation(); onToggleLike(); }}>
        {liked ? <span className="bbm-card-wish-on" style={{ WebkitMaskImage: `url("${bbmIcon("card-wish-off")}")`, maskImage: `url("${bbmIcon("card-wish-off")}")` }} aria-hidden="true" /> : <img src={bbmIcon("card-wish-off")} alt="" aria-hidden="true" />}
      </button>
    </article>
  );
}

// ── PC 한줄 광고로 보기(테스트 서버 dev.bbmuseum car-list-text-view 실측 10/9): 머리줄 #F4F4F4 반경 8 · 줄 56 · 구분선 #EBEBEB
// 열: 선택 30 · 모델 170 · 색상 56 · 연식(연형) 102 · 연료 108 · 주행거리 98 · 지역 72 · 판매자 72 · 가격(만원) 84 · 찜 36
const textViewColors: Record<string, string> = { 흰색: "#FFFFFF", 진주색: "#F4F1E8", 검정색: "#000000", 검정투톤: "#1A1A1A", 은색: "#C9CDD2", 명은색: "#D8DBDF", 은회색: "#A9AEB4", 쥐색: "#6E7277", 회색: "#8C8C8C", 청색: "#1F4E99", 하늘색: "#8EC5EC", 빨간색: "#D7263D", 자주색: "#7A2B5E", 분홍색: "#F2A7BB", 주황색: "#F28C28", 노란색: "#F5C518", 갈색: "#7B5134", 갈대색: "#B9A27A", 연금색: "#D8C27E", 녹색: "#2E7D32", 담녹색: "#7FA37C", 연두색: "#A6CE39", 청옥색: "#2A9D8F", 은하색: "#9DA3AF" };
const textViewYear = (car: Car, spec: string) => {
  const yy = car.filter?.year ? String(car.filter.year).slice(-2) : "";
  const month = spec.match(/(\d{2})년(\d{2})월/);
  if (month) return `${month[1]}/${month[2]}(${yy || month[1]})`;
  const only = spec.match(/(\d{2})년식|(?:^|\s)(\d{4})(?:\s|$)/);
  const y = only?.[1] ?? only?.[2]?.slice(-2) ?? yy;
  return y ? `${y}/00(${yy || y})` : "-";
};
export function BbmTextViewTable({ cars, likedIds, onOpen, onToggleLike }: { cars: Car[]; likedIds: number[]; onOpen: (car: Car) => void; onToggleLike: (car: Car) => void }) {
  const [checked, setChecked] = useState<number[]>([]);
  return (
    <div className="bbm-text-view" role="table" aria-label="한줄 광고 목록">
      <div className="bbm-text-view__head" role="row">
        <span className="bbm-text-view__cell is-check" role="columnheader" aria-label="선택" />
        <span className="bbm-text-view__cell is-model" role="columnheader">모델</span>
        <span className="bbm-text-view__cell" role="columnheader">색상</span>
        <span className="bbm-text-view__cell" role="columnheader">연식(연형)</span>
        <span className="bbm-text-view__cell" role="columnheader">연료</span>
        <span className="bbm-text-view__cell" role="columnheader">주행거리</span>
        <span className="bbm-text-view__cell" role="columnheader">지역</span>
        <span className="bbm-text-view__cell" role="columnheader">판매자</span>
        <span className="bbm-text-view__cell is-price" role="columnheader">가격(만원)</span>
        <span className="bbm-text-view__cell is-wish" role="columnheader" aria-label="찜" />
      </div>
      {cars.map((car) => {
        const spec = bbmCardSpec(car, true);
        const parts = spec.split(" · ");
        const mileage = parts.find((part) => /\d(만|천)?km$|\d시간$/.test(part)) ?? "-";
        const fuel = car.filter?.fuel ?? parts.find((part) => /가솔린|디젤|전기|하이브리드|LPG|수소/.test(part)) ?? "-";
        const color = car.filter?.color;
        const price = car.price.match(/[\d,]+/)?.[0] ?? "상담";
        const liked = likedIds.includes(car.id);
        const isChecked = checked.includes(car.id);
        return (
          <div key={car.id} className="bbm-text-view__row" role="row" tabIndex={0} aria-label={`${cardTitleText(car)} 상세 보기`} onClick={() => onOpen(car)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onOpen(car); } }}>
            <span className="bbm-text-view__cell is-check" role="cell">
              <button type="button" className={`bbm-text-view__check${isChecked ? " is-checked" : ""}`} aria-label={`${car.title} 선택`} aria-pressed={isChecked} onClick={(event) => { event.stopPropagation(); setChecked((current) => current.includes(car.id) ? current.filter((id) => id !== car.id) : [...current, car.id]); }} />
            </span>
            <span className="bbm-text-view__cell is-model" role="cell">{cardTitleText(car)}</span>
            <span className="bbm-text-view__cell" role="cell">{color ? <i className="bbm-text-view__color" style={{ background: textViewColors[color] ?? "transparent" }} title={color} aria-label={color} /> : "-"}</span>
            <span className="bbm-text-view__cell" role="cell">{textViewYear(car, spec)}</span>
            <span className="bbm-text-view__cell" role="cell">{fuel.replace("가솔린 하이브리드", "하이브리드")}</span>
            <span className="bbm-text-view__cell" role="cell">{mileage}</span>
            <span className="bbm-text-view__cell" role="cell">{car.place.split(" ")[0] || "-"}</span>
            <span className="bbm-text-view__cell" role="cell">{sellerLabel(car)}</span>
            <span className="bbm-text-view__cell is-price" role="cell">{price}</span>
            <span className="bbm-text-view__cell is-wish" role="cell">
              <button type="button" className={`bbm-text-view__wish${liked ? " is-liked" : ""}`} aria-label={`${car.title} ${liked ? "찜 해제" : "찜"}`} aria-pressed={liked} onClick={(event) => { event.stopPropagation(); onToggleLike(car); }}>
                <span style={{ WebkitMaskImage: `url("${bbmIcon("card-wish-off")}")`, maskImage: `url("${bbmIcon("card-wish-off")}")` }} aria-hidden="true" />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── 모바일 하단 탭바: 홈 · 채팅 · 매물등록(＋ 원형) · 커뮤니티 · 마이
// 푸터 메뉴 6개 시안(2026-12-01 「푸터 메뉴를 초톳처럼 6개로」, 미리보기 `&footer=six`): 홈 · 숏폼 · 커뮤니티 · 차량검색 · 판매 · 마이.
// 치수 = 초톳 푸터 실측, 선택 = 네이버 카페 방식(채운 아이콘), 아이콘 = 레딧 공식 원본, 색은 판매 파랑만. 매물 목록 화면이라 「차량검색」이 선택 상태다.
// 6칸 푸터가 기본. 이전 5칸은 `&footer=old`로만 비교용으로 본다(서버 렌더에서도 기본은 6칸).
export const bbmFooterSix = typeof window === "undefined" || new URLSearchParams(window.location.search).get("footer") !== "old";
export const bbmFooterSixItems: Array<[string, string]> = [["홈", "home"], ["숏폼카", "video-post"], ["차량검색", "search"], ["판매", "add"], ["커뮤니티", "users"], ["마이", "profile"]];
export const bbmFooterSixIcon = (name: string, active: boolean) => `url("${asset(`bbm/footer6/${name}-${active ? "fill" : "outline"}.svg`)}")`;
export const bbmFooterSixChoose = (label: string, icon: string, onNotify: (message: string) => void) => {
  if (icon === "search") return;
  if (icon === "users") {
    window.location.assign(new URL("community/naver-cafe-list.html", window.location.href).toString());
    return;
  }
  onNotify(`${label}은(는) 정식 서비스에서 이용해 주세요.`);
};
function BbmBottomGnbSix({ onNotify }: { onNotify: (message: string) => void }) {
  return (
    <nav className="bbm-bottom-gnb is-six" aria-label="하단 메뉴">
      <div className="bbm-bottom-gnb__inner">
        {bbmFooterSixItems.map(([label, icon]) => {
          const active = icon === "search";
          return (
            <button key={label} type="button" className={`bbm-bottom-gnb__item${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => bbmFooterSixChoose(label, icon, onNotify)}>
              {icon === "add"
                ? <span className="bbm-bottom-gnb6__sell" aria-hidden="true"><span className="bbm-bottom-gnb6__icon" style={{ ["--gnb6-icon" as string]: bbmFooterSixIcon(icon, false) }} /></span>
                : <span className="bbm-bottom-gnb6__icon" aria-hidden="true" style={{ ["--gnb6-icon" as string]: bbmFooterSixIcon(icon, active) }} />}
              <span className="bbm-bottom-gnb__label">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function BbmBottomGnb({ onNotify }: { onNotify: (message: string) => void }) {
  if (bbmFooterSix) return <BbmBottomGnbSix onNotify={onNotify} />;
  const items: Array<[string, string]> = [["홈", "home"], ["채팅", "chat"], ["매물등록", "register"], ["커뮤니티", "community"], ["마이", "my"]];
  const chooseBottomMenu = (label: string, icon: string) => {
    if (icon === "home") return;
    if (icon === "community") {
      window.location.assign(new URL("community/naver-cafe-list.html", window.location.href).toString());
      return;
    }
    onNotify(`${label}은(는) 정식 서비스에서 이용해 주세요.`);
  };
  return (
    <nav className="bbm-bottom-gnb" aria-label="하단 메뉴">
      <img className="bbm-bottom-gnb__background" src={bbmIcon("m-gnb-background")} alt="" aria-hidden="true" />
      <div className="bbm-bottom-gnb__inner">
        {items.map(([label, icon]) => icon === "register" ? (
          <button key={label} type="button" className="bbm-bottom-gnb__item is-register" onClick={() => onNotify("매물등록은 정식 서비스에서 이용해 주세요.")}>
            <span className="bbm-bottom-gnb__register-button"><img src={bbmIcon("m-gnb-register")} alt="" aria-hidden="true" /></span>
            <span className="bbm-bottom-gnb__register-label">{label}</span>
          </button>
        ) : (
          <button key={label} type="button" className={`bbm-bottom-gnb__item${icon === "home" ? " is-active" : ""}`} aria-current={icon === "home" ? "page" : undefined} onClick={() => chooseBottomMenu(label, icon)}>
            <img src={bbmIcon(`m-gnb-${icon}`)} alt="" aria-hidden="true" />
            <span className="bbm-bottom-gnb__label">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

// ── QF-085·086: 제조사 칩 모달·시트(원본: 검색칸 + 국산차/수입차 인기/수입차 이름순 로고 목록, 매물 수, 오른쪽 셰브론)
export type BbmMakerRow = { label: string; key: string; count: number | null };
export function BbmMakerList({ sections, selected, renderLogo, onChoose, allowEmpty = false }: { allowEmpty?: boolean; sections: Array<{ title: string; rows: BbmMakerRow[] }>; selected?: string | null; renderLogo: (key: string, label: string) => ReactNode; onChoose: (key: string) => void }) {
  const [query, setQuery] = useState("");
  const keyword = query.trim();
  return (
    <div className="bbm-maker-list">
      <div className="bbm-maker-search-wrap"><label className="bbm-maker-search"><img src={bbmIcon("m-header-search")} alt="" aria-hidden="true" /><input value={query} placeholder="검색" aria-label="제조사 검색" onChange={(event) => setQuery(event.target.value)} /></label></div>
      {sections.map((section) => {
        const rows = section.rows.filter((row) => !keyword || row.label.includes(keyword));
        if (!rows.length) return null;
        return (
          <section key={section.title} className="bbm-maker-section">
            <p className="bbm-maker-section-title">{section.title}</p>
            {rows.map((row) => (
              <button key={`${section.title}-${row.label}`} type="button" className={`bbm-maker-row${selected === row.key ? " is-selected" : ""}${row.count === 0 ? " is-empty" : ""}`} disabled={row.count === 0 && !allowEmpty} onClick={() => onChoose(row.key)}>
                <span className="bbm-maker-logo">{renderLogo(row.key, row.label)}</span>
                <span className="bbm-maker-name">{row.label}</span>
                {row.count === null ? null : <span className="bbm-maker-count">{row.count.toLocaleString("ko-KR")}</span>}
                <i className="bbm-maker-chevron" aria-hidden="true" />
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}

// ── "모델" 칩 모달·시트: 그 제조사의 모델 목록. 고르면 퀵필터 모델 선택과 같은 동작
export function BbmModelList({ rows, selected, onChoose }: { rows: Array<{ name: string; label: string; count: number | null }>; selected?: string | null; onChoose: (name: string) => void }) {
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLocaleLowerCase("ko-KR");
  const visibleRows = rows.filter((row) => !keyword || `${row.label} ${row.name}`.toLocaleLowerCase("ko-KR").includes(keyword));
  const availableCount = rows.filter((row) => (row.count ?? 0) > 0).length;
  if (!rows.length) return <p className="bbm-maker-empty">모델 정보 없음</p>;
  return (
    <div className="bbm-maker-list is-model-list">
      <div className="bbm-maker-search-wrap"><label className="bbm-maker-search"><img src={bbmIcon("m-header-search")} alt="" aria-hidden="true" /><input value={query} placeholder="모델 검색" aria-label="모델 검색" onChange={(event) => setQuery(event.target.value)} /></label></div>
      <p className="bbm-model-summary">전체 {rows.length.toLocaleString("ko-KR")}개 · 현재 매물 {availableCount.toLocaleString("ko-KR")}개 모델</p>
      {visibleRows.map((row) => (
        <button key={row.name} type="button" className={`bbm-maker-row is-model${selected === row.name ? " is-selected" : ""}${row.count === 0 ? " is-empty" : ""}`} disabled={row.count === 0} onClick={() => onChoose(row.name)}>
          <i className="bbm-model-check" aria-hidden="true" />
          <span className="bbm-maker-name">{row.label}</span>
          {row.count === null ? null : <span className="bbm-maker-count">{row.count.toLocaleString("ko-KR")}</span>}
        </button>
      ))}
      {!visibleRows.length ? <p className="bbm-maker-empty">검색 결과가 없습니다.</p> : null}
    </div>
  );
}
