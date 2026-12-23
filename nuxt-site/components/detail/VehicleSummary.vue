<script setup lang="ts">
// 리액트 VehicleSummary(detail/index.tsx). 실매물은 목록 카드(BbmResultCard mobile, detailSummary)를 그대로 쓰고, 없으면 벤틀리 시안.
import { ref } from "vue";
import { asset, detailVehiclePlate, formatMileage, getActiveDetailCar } from "@proto/data";
import { bbmSampleHorsepower } from "@proto/data/bbm-card-samples";
import { useDetailUi } from "../../composables/detail/useDetailUi";
import { useLocationLinks, useLocationWrap } from "../../composables/detail/useLocationWrap";
import BbmResultCard from "../listing/BbmResultCard.vue";
import HeartFilledIcon from "../icons/HeartFilledIcon.vue";
import HeartIcon from "../icons/HeartIcon.vue";
import DetailSellerInfo from "./DetailSellerInfo.vue";
import { isOverviewMode, overviewSpecIcon, overviewTransmission } from "./overview-facts";
import { carFacts, detailLocationDong, isBmwM3CompetitionXDrive, NO_INFO } from "./detail-local";

const ui = useDetailUi();
const car = getActiveDetailCar();
const summarySpecs = ["2019", formatMileage("42,920 km"), "가솔린", detailVehiclePlate, "1인소유"];
const summaryRef = ref<HTMLElement | null>(null);
useLocationWrap(summaryRef);
useLocationLinks(summaryRef, car);
// 상단 메타의 마력은 유지한다. 아래 차량 정보 8칸에서만 마력을 제외한다.
const detailPower = car && !car.deutschSource ? (isBmwM3CompetitionXDrive(car, (car.modelGroup ?? car.title).trim()) ? "510마력" : bbmSampleHorsepower(car.id)) : undefined;
const detailBodyType = car ? carFacts(car).find(([label]) => label === "바디타입")?.[1] : undefined;
// &facts=overview: 마력 · 바디타입은 아래 차량 정보에만 두고, 요약 줄은 연식 · 정확한 주행거리 · 연료 · 변속기(마력 자리에 넣는다)
const overview = isOverviewMode(car);
const noop = () => undefined;
</script>
<template>
  <section v-if="car" ref="summaryRef" class="vehicle-summary is-list-summary marketplace is-bbm-m is-qf-guazi" :class="{ 'is-overview': overview }"><div class="bbm-m-list">
    <BbmResultCard :car="car" :location-dong="detailLocationDong(car)" :detail-location="{}" variant="mobile" detail-summary :detail-power="overview && car ? overviewTransmission(car) : detailPower" :detail-body-type="overview || detailBodyType === NO_INFO ? undefined : detailBodyType" :full-mileage="overview" :spec-icon="overview ? overviewSpecIcon : undefined" :liked="ui.liked" @toggle-like="ui.setLiked(!ui.liked)" @open="noop" @chat="noop" />
  </div>
    <p class="detail-posted-line"><img :src="asset('bbm/autoscout24-clock-54b8e0b2-balanced.svg')" alt="" aria-hidden="true" :draggable="false" /><span>{{ car.posted }}</span></p>
    <DetailSellerInfo :car="car" /></section>
  <section v-else class="vehicle-summary">
    <div class="vehicle-title-row"><h1>2019 벤틀리 컨티넨탈 GT 3세대 6.0 퍼스트 에디션</h1><button type="button" aria-label="매물 저장" :aria-pressed="ui.liked" @click="ui.setLiked(!ui.liked)"><HeartFilledIcon v-if="ui.liked" /><HeartIcon v-else /><span>{{ ui.liked ? "저장됨" : "저장" }}</span></button></div>
    <div class="vehicle-spec-row" aria-label="차량 핵심 정보">
      <span v-for="spec in summarySpecs" :key="spec">{{ spec }}</span>
    </div>
    <div class="detail-price-row">
      <strong>1억 4,500만원</strong>
      <button type="button" @click="ui.setSheet('priceHistory')">가격 변동</button>
    </div>
    <p class="vehicle-finance">할부 예상 월 153만원부터</p>
    <p class="vehicle-phone-note">판매자가 안심번호로 연락을 받아요</p>
    <div class="detail-contact-row" aria-label="판매자 연락">
      <a href="tel:05062469261">안심번호</a>
      <button type="button" @click="ui.notify('카카오 상담을 준비했어요')">카카오</button>
      <button type="button" @click="ui.setSheet('contact')">채팅</button>
    </div>
    <div class="vehicle-location-row">
      <p>서울 서초구 양재동</p>
      <span>등록 2개월 전</span>
    </div>
  </section>
</template>
<style>
/* &facts=overview: 차명 → 메타 → 지역 → 가격 → 등록시간. 아이콘은 모두 16 · 글자와 3으로 맞춰 줄마다 글자 시작선이 같다. */
.vehicle-summary.is-list-summary.is-overview .bbm-card-content { display: flex !important; flex-direction: column; align-items: stretch; }
.is-overview .bbm-card-text, .is-overview .bbm-card-meta { display: contents !important; }
.is-overview .bbm-card-price-badges { order: 2; }
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-spec { display: flex; height: auto; min-height: 20px; flex-wrap: wrap; gap: 2px 10px; margin-top: 6px; overflow: visible; white-space: nowrap; }
.is-overview .bbm-card-spec-pair { display: inline-flex; align-items: center; gap: 3px; }
.is-overview .bbm-card-spec-pair i { display: block; width: 16px; height: 16px; flex: 0 0 16px; }
.is-overview .bbm-card-spec-pair b { display: block; width: 16px; height: 16px; background: #222; -webkit-mask: var(--pair-icon) center / contain no-repeat; mask: var(--pair-icon) center / contain no-repeat; }
.is-overview .bbm-card-spec-seller { display: none; }
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-location { order: 1; align-items: flex-start; gap: 3px; margin: 4px 0 0; }
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-location img { width: 16px; height: 16px; flex: 0 0 16px; margin: 2px 0 0; }
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-location-text,
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-location-text > span,
.vehicle-summary.is-list-summary.is-overview .bbm-card-location-row > span:first-child { color: #595959; font-size: 14px; line-height: 20px; }
.vehicle-summary.is-list-summary.is-overview .bbm-card-location-part.is-complex { color: #595959; }
.vehicle-summary.is-list-summary.is-overview .bbm-card-location-part.is-complex.is-link { color: #595959; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
.vehicle-summary.is-list-summary.is-overview .bbm-result-card.is-mobile .bbm-card-price-badges { margin-top: 12px; }
.vehicle-summary.is-list-summary.is-overview .detail-posted-line { gap: 3px; margin: 8px 16px 20px; color: #595959; font-size: 14px; line-height: 20px; }
.vehicle-summary.is-list-summary.is-overview .detail-posted-line img { width: 16px; height: 16px; flex: 0 0 16px; margin: 0; transform: none; }
.vehicle-summary.is-list-summary.is-overview .bbm-card-detail-title-row .bbm-card-wish { margin-bottom: -2px; }
</style>
