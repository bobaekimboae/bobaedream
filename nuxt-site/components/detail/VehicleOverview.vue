<script setup lang="ts">
// 차량 정보 「두비카식 2열」 시안(&facts=overview). 아이콘은 원본 SVG를 mask로 글자색만 입힌다.
import { ref } from "vue";
import { asset, type Car } from "@proto/data";
import SectionCard from "./SectionCard.vue";
import { overviewFacts, overviewIcon } from "./overview-facts";

const props = defineProps<{ car: Car }>();
const { main, more } = overviewFacts(props.car);
const expanded = ref(false);
const iconStyle = (icon: string) => {
  const { path, transform } = overviewIcon(icon);
  const url = `url("${asset(path)}")`;
  return { maskImage: url, WebkitMaskImage: url, transform };
};
</script>
<template>
  <SectionCard title="차량 정보" class-name="vehicle-info-card is-overview">
    <dl class="overview-facts">
      <div v-for="fact in (expanded ? [...main, ...more] : main)" :key="fact.label">
        <i aria-hidden="true" :style="iconStyle(fact.icon)" />
        <span><dt>{{ fact.label }}</dt><dd :class="{ 'is-empty': fact.value === '정보 없음' }">{{ fact.value }}</dd></span>
      </div>
    </dl>
    <button type="button" class="overview-more" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? "정보 접기" : "정보 더보기" }}</button>
  </SectionCard>
</template>
<style>
.overview-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; margin: 4px 0 0; padding: 0; }
.overview-facts > div { display: flex; align-items: center; gap: 12px; min-width: 0; }
.overview-facts i { flex: none; width: 24px; height: 24px; background: #222; mask: center / contain no-repeat; -webkit-mask: center / contain no-repeat; }
.overview-facts span { display: block; min-width: 0; }
.overview-facts dt { margin: 0; color: #595959; font-size: 14px; font-weight: 400; line-height: 20px; }
.overview-facts dd { margin: 0; color: #222; font-size: 16px; font-weight: 600; line-height: 22px; word-break: keep-all; }
.overview-facts dd.is-empty { color: #767676; font-weight: 400; }
.overview-more { display: block; width: 100%; height: 44px; margin: 20px 0 12px; border: 0; border-radius: 22px; background: #f4f4f4; color: #222; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
.overview-more:focus-visible { outline: 2px solid #222; outline-offset: 2px; }
</style>
