<script setup lang="ts">
// 차량 고르기 = 알파 서버의 리뷰 차량 선택 화면을 그대로 옮긴 것.
// 원본: 18st-bobaedream-front app/components/community/carReview/CarReviewModelSearchModal.vue
//       + app/composables/car/vehicle-review/useCarReviewVehicleSelection.ts (017f81f)
// 단계: 제조사 → 모델 → 세부모델 → 등급(연료·구동 → 등급 → 세부등급) → 연식, 맨 끝 「적용하기」.
// 자료: 알파 기준표 API(/v2/car-categories/cars/catalog/*)를 받아 둔 사본 public/alpha-catalog/
//       (GitHub Pages에서는 알파 API를 직접 부를 수 없어 사본을 쓴다. 다시 받기: python3 nuxt-review/scripts/build-alpha-catalog.py)
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRuntimeConfig } from "#app";
import type { CarModel, Powertrain } from "../lib/data";

type Maker = { id: number; name: string; name_en: string | null; logo: string | null; country: string | null; rank: number | null };
type Group = { id: number; name: string; name_en: string | null; rank: number | null };
type Model = { id: number; name: string; generation: string | null; code: string | null; rel_year: string | null; image_url: string | null };
type LevelClass = { id: number; name: string };
type Level = { id: number; name: string; classes: LevelClass[] };
type LevelGroup = { name: string; fuel: string | null; drive: string | null; levels: Level[] };
type MakerFile = { models: Record<string, Model[]>; levels: Record<string, LevelGroup[]>; years: Record<string, number[]> };
type Step = "maker" | "group" | "model" | "level" | "year";

defineProps<{ title?: string }>();
const emit = defineEmits<{ close: []; pick: [CarModel] }>();

const base = (useRuntimeConfig().app.baseURL || "/").replace(/\/?$/, "/");
const icon = (n: string) => `${base}alpha-catalog/icons/${n}.svg`;

const step = ref<Step>("maker");
const keyword = ref("");
const loading = ref(false);
const error = ref("");
const makers = ref<Maker[]>([]);
const groupsByMaker = ref<Record<string, Group[]>>({});
const makerFile = ref<MakerFile | null>(null);
const fileCache = new Map<number, MakerFile>();
const maker = ref<Maker | null>(null);
const group = ref<Group | null>(null);
const model = ref<Model | null>(null);
const fuelGroup = ref<LevelGroup | null>(null);
const level = ref<Level | null>(null);
const vehicleClass = ref<LevelClass | null>(null);
const selectedYear = ref("");
const expandedFuel = ref<string | null>(null);
const expandedLevel = ref<number | null>(null);
const listRef = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);

const CODE_MAKERS = new Set(["BMW", "벤츠", "포르쉐"]);
const titles: Record<Step, string> = { maker: "제조사", group: "모델", model: "세부모델", level: "등급", year: "연식" };
const title = computed(() => titles[step.value]);
const getModelLabel = (item: Model) => {
  const generation = item.generation ? `${item.generation}세대` : "";
  /* 보배드림 규칙(알파와 다름): 코드네임은 BMW·벤츠·포르쉐만. 검색은 모든 제조사 코드로 된다. */
  const codeMaker = CODE_MAKERS.has(maker.value?.name ?? "");
  const showCode = !!item.code && codeMaker && !item.name.includes(item.code);
  /* 그 밖 제조사는 알파 이름에 붙은 코드도 뗀다(그랜저IG 하이브리드 → 그랜저 하이브리드, i30 PD → i30). */
  const stripped = !codeMaker && item.code
    ? item.name.replace(new RegExp(`(?:(?<=[가-힣])|\\s)${item.code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`), "").replace(/\s+/g, " ").trim()
    : item.name;
  const name = stripped || item.name;
  return [name, generation && !item.name.includes(generation) ? generation : "", showCode ? item.code : ""].filter(Boolean).join(" ");
};
/* 알파의 빈 이름 「-」는 화면에서 뜻이 보이게 바꾼다(저장 값에는 넣지 않음). */
const levelName = (n: string) => (n.trim() === "-" ? "등급 구분 없음" : n);
const className = (n: string) => (n.trim() === "-" ? "세부등급 구분 없음" : n);
const getFuelGroupLabel = (item: LevelGroup) => [item.fuel, item.drive].filter(Boolean).join(" / ") || item.name;
const getFuelGroupKey = (item: LevelGroup) => JSON.stringify([item.fuel, item.drive, item.name]);
const matches = (...values: (string | null | undefined)[]) => {
  const query = keyword.value.replace(/\s/g, "").toLocaleLowerCase();
  return values.some((value) => value?.replace(/\s/g, "").toLocaleLowerCase().includes(query));
};
const rankOrder = (a: { rank?: number | null }, b: { rank?: number | null }) => (a.rank ?? Infinity) - (b.rank ?? Infinity);

const makerSections = computed(() => {
  const domestic = makers.value.filter((item) => item.country === "KR");
  const imported = makers.value.filter((item) => item.country !== "KR");
  return [
    { title: "국산차", items: domestic },
    { title: "수입차 인기 제조사", items: imported.filter((item) => item.rank).sort(rankOrder) },
    { title: "수입차 이름순", items: imported.filter((item) => !item.rank).sort((a, b) => a.name.localeCompare(b.name, "ko")) },
  ]
    .map((section) => ({ ...section, items: section.items.filter((item) => matches(item.name, item.name_en)) }))
    .filter((section) => section.items.length);
});
const groups = computed(() => (maker.value ? groupsByMaker.value[String(maker.value.id)] ?? [] : []));
const groupSections = computed(() =>
  [
    { title: "인기모델", items: groups.value.filter((item) => item.rank).sort(rankOrder) },
    { title: "이름순", items: groups.value.filter((item) => !item.rank).sort((a, b) => a.name.localeCompare(b.name, "ko")) },
  ]
    .map((section) => ({ ...section, items: section.items.filter((item) => matches(item.name, item.name_en)) }))
    .filter((section) => section.items.length),
);
const models = computed(() => (group.value && makerFile.value ? makerFile.value.models[String(group.value.id)] ?? [] : []));
const filteredModels = computed(() => models.value.filter((item) => matches(getModelLabel(item), item.code)));
const levelGroups = computed(() => (model.value && makerFile.value ? makerFile.value.levels[String(model.value.id)] ?? [] : []));
const filteredLevelGroups = computed(() =>
  levelGroups.value
    .map((item) => {
      const groupMatches = matches(item.name, getFuelGroupLabel(item));
      return {
        ...item,
        levels: item.levels
          .map((entry) => ({ ...entry, classes: groupMatches || matches(entry.name) ? entry.classes : entry.classes.filter((option) => matches(option.name)) }))
          .filter((entry) => groupMatches || matches(entry.name) || entry.classes.length),
      };
    })
    .filter((item) => item.levels.length),
);
const years = computed(() => (model.value && makerFile.value ? makerFile.value.years[String(model.value.id)] ?? [] : []));
const filteredYears = computed(() => years.value.filter((y) => matches(String(y))));
const isEmpty = computed(
  () =>
    ({
      maker: makerSections.value.length,
      group: groupSections.value.length,
      model: filteredModels.value.length,
      level: filteredLevelGroups.value.length,
      year: filteredYears.value.length,
    })[step.value] === 0,
);
const canApply = computed(() =>
  Boolean(!loading.value && !error.value && maker.value && group.value && model.value && level.value && vehicleClass.value && years.value.some((y) => String(y) === selectedYear.value)),
);

let requestId = 0;
async function loadStep() {
  const id = ++requestId;
  error.value = "";
  try {
    if (step.value === "maker" && !makers.value.length) {
      loading.value = true;
      const d = (await (await fetch(`${base}alpha-catalog/makers.json`)).json()) as { makers: Maker[]; groups: Record<string, Group[]> };
      if (id === requestId) { makers.value = d.makers; groupsByMaker.value = d.groups; }
    } else if (step.value === "model" && maker.value) {
      const m = maker.value;
      const cached = fileCache.get(m.id);
      if (cached) { makerFile.value = cached; return; }
      loading.value = true;
      const d = (await (await fetch(`${base}alpha-catalog/m/${m.id}.json`)).json()) as MakerFile;
      fileCache.set(m.id, d);
      if (id === requestId) makerFile.value = d;
    } else if (step.value === "year" && !years.value.some((y) => String(y) === selectedYear.value)) {
      selectedYear.value = "";
    }
  } catch {
    if (id === requestId) error.value = "차량 정보를 불러오지 못했습니다. 다시 시도해주세요.";
  } finally {
    if (id === requestId) loading.value = false;
  }
}
function moveTo(next: Step) {
  step.value = next;
  keyword.value = "";
  void loadStep();
}
function reset() {
  maker.value = null;
  group.value = null;
  model.value = null;
  fuelGroup.value = null;
  level.value = null;
  vehicleClass.value = null;
  selectedYear.value = "";
  expandedFuel.value = null;
  expandedLevel.value = null;
  moveTo("maker");
}
function selectMaker(item: Maker) {
  maker.value = item;
  group.value = null;
  model.value = null;
  if (fileCache.get(item.id)) makerFile.value = fileCache.get(item.id)!;
  moveTo("group");
}
function selectGroup(item: Group) {
  group.value = item;
  model.value = null;
  moveTo("model");
}
function selectModel(item: Model) {
  model.value = item;
  fuelGroup.value = null;
  level.value = null;
  vehicleClass.value = null;
  selectedYear.value = "";
  expandedFuel.value = null;
  expandedLevel.value = null;
  moveTo("level");
}
function selectClass(fuel: LevelGroup, entry: Level, option: LevelClass) {
  fuelGroup.value = fuel;
  level.value = entry;
  vehicleClass.value = option;
  selectedYear.value = "";
  moveTo("year");
}
function back() {
  const previous: Partial<Record<Step, Step>> = { group: "maker", model: "group", level: "model", year: "level" };
  const next = previous[step.value];
  if (next) moveTo(next);
}
function toggleFuel(name: string) {
  expandedFuel.value = expandedFuel.value === name ? null : name;
  expandedLevel.value = null;
}

/** 알파 연료 이름 → 리뷰 동력원(별점 항목이 바뀐다) */
const powertrainOf = (fuel: string, levelName: string): Powertrain => {
  const t = `${fuel} ${levelName}`;
  if (/플러그인|PHEV/i.test(t)) return "phev";
  if (/하이브리드|\+전기|HEV/i.test(t)) return "hybrid";
  if (/전기|수소|EV/i.test(fuel)) return "ev";
  return "ice";
};
function applyVehicle() {
  if (!canApply.value || !maker.value || !group.value || !model.value || !level.value || !vehicleClass.value) return;
  const fuel = fuelGroup.value?.fuel ?? fuelGroup.value?.name ?? "";
  const modelLabel = getModelLabel(model.value);
  emit("pick", {
    id: `alpha:${maker.value.id}:${group.value.id}:${model.value.id}:${level.value.id}:${vehicleClass.value.id}:${selectedYear.value}`,
    brand: maker.value.name,
    model: group.value.name,
    trim: [modelLabel, level.value.name, vehicleClass.value.name].filter((v) => v && v.trim() !== "-").join(" "), /* 알파 빈 값 「-」는 빼고 붙인다 */
    powertrain: powertrainOf(fuel, level.value.name),
    brandLogo: maker.value.logo ?? "",
    photo: model.value.image_url && !model.value.image_url.endsWith(".") ? model.value.image_url : "",
    year: Number(selectedYear.value),
  });
}
const hideBroken = (e: Event) => { (e.target as HTMLImageElement).style.visibility = "hidden"; };

watch(step, async () => {
  await nextTick();
  if (listRef.value) listRef.value.scrollTop = 0;
});
const onKey = (e: KeyboardEvent) => e.key === "Escape" && emit("close");
let prev = "";
onMounted(async () => {
  document.addEventListener("keydown", onKey);
  prev = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  reset();
  await nextTick();
  root.value?.querySelector<HTMLElement>(".crm__close")?.focus({ preventScroll: true });
});
onBeforeUnmount(() => {
  ++requestId;
  document.removeEventListener("keydown", onKey);
  document.body.style.overflow = prev;
});
</script>

<template>
  <div class="crm" :style="{ '--crm-radio': `url(${icon('car-review-radio-selected_20')})` }" @click.self="emit('close')">
    <div ref="root" class="crm__panel" role="dialog" aria-modal="true" :aria-label="title">
      <header class="crm__hd">
        <button v-if="step !== 'maker'" type="button" class="crm__icon crm__back" aria-label="뒤로" @click="back"><img :src="icon('car-review-back_24')" alt="" /></button>
        <h2 class="crm__title">{{ title }}</h2>
        <button type="button" class="crm__icon crm__close" aria-label="닫기" @click="emit('close')"><img :src="icon('car-review-close_24')" alt="" /></button>
      </header>
      <div class="crm__search">
        <label class="crm__search-field">
          <img :src="icon('car-review-search_20')" alt="" />
          <input v-model="keyword" type="search" :aria-label="`${title} 검색`" placeholder="검색" />
        </label>
      </div>
      <div ref="listRef" class="crm__list" :aria-busy="loading">
        <p v-if="loading" class="crm__message" role="status">차량 정보를 불러오는 중입니다.</p>
        <div v-else-if="error" class="crm__message" role="alert">
          <p>{{ error }}</p>
          <button type="button" class="crm__retry" @click="loadStep">다시 시도</button>
        </div>
        <template v-else>
          <template v-if="step === 'maker'">
            <section v-for="section in makerSections" :key="section.title" class="crm__section">
              <h3>{{ section.title }}</h3>
              <button v-for="item in section.items" :key="item.id" type="button" class="crm__item" @click="selectMaker(item)">
                <span class="crm__logo"><img v-if="item.logo" :src="item.logo" alt="" @error="hideBroken" /></span>
                <span class="crm__label">{{ item.name }}</span>
                <img :src="icon('car-review-next_20')" class="crm__next" alt="" />
              </button>
            </section>
          </template>
          <template v-else-if="step === 'group'">
            <section v-for="section in groupSections" :key="section.title" class="crm__section">
              <h3>{{ section.title }}</h3>
              <button v-for="item in section.items" :key="item.id" type="button" class="crm__item" @click="selectGroup(item)">
                <span class="crm__label">{{ item.name }}</span>
                <img :src="icon('car-review-next_20')" class="crm__next" alt="" />
              </button>
            </section>
          </template>
          <template v-else-if="step === 'model'">
            <p v-if="!keyword && filteredModels.length" class="crm__group-name">{{ group?.name }} 전체</p>
            <button v-for="item in filteredModels" :key="item.id" type="button" class="crm__item" @click="selectModel(item)">
              <span class="crm__thumbnail"><img v-if="item.image_url" :src="item.image_url" alt="" @error="hideBroken" /></span>
              <span class="crm__label">
                <span>{{ getModelLabel(item) }}</span>
                <small v-if="item.rel_year">({{ item.rel_year }})</small>
              </span>
              <img :src="icon('car-review-next_20')" class="crm__next" alt="" />
            </button>
          </template>
          <template v-else-if="step === 'level'">
            <section v-for="fuel in filteredLevelGroups" :key="getFuelGroupKey(fuel)" class="crm__fuel">
              <button type="button" class="crm__item crm__toggle" :aria-expanded="!!keyword || expandedFuel === getFuelGroupKey(fuel)" @click="toggleFuel(getFuelGroupKey(fuel))">
                <span class="crm__label">{{ getFuelGroupLabel(fuel) }}</span>
                <img :src="icon(keyword || expandedFuel === getFuelGroupKey(fuel) ? 'car-review-up_20' : 'car-review-down_20')" class="crm__chevron" alt="" />
              </button>
              <div v-if="keyword || expandedFuel === getFuelGroupKey(fuel)" class="crm__levels">
                <div v-for="entry in fuel.levels" :key="entry.id" class="crm__level">
                  <button type="button" class="crm__item crm__toggle" :aria-expanded="!!keyword || expandedLevel === entry.id" @click="expandedLevel = expandedLevel === entry.id ? null : entry.id">
                    <span class="crm__label">{{ levelName(entry.name) }}</span>
                    <img :src="icon(keyword || expandedLevel === entry.id ? 'car-review-up_20' : 'car-review-down_20')" class="crm__chevron" alt="" />
                  </button>
                  <div v-if="keyword || expandedLevel === entry.id" class="crm__classes">
                    <button v-for="option in entry.classes" :key="option.id" type="button" class="crm__item" @click="selectClass(fuel, entry, option)">
                      <span class="crm__label">{{ className(option.name) }}</span>
                      <img :src="icon('car-review-next_20')" class="crm__next" alt="" />
                    </button>
                    <p v-if="!entry.classes.length" class="crm__message">선택 가능한 세부등급이 없습니다.</p>
                  </div>
                </div>
              </div>
            </section>
          </template>
          <div v-else-if="step === 'year'" class="crm__years" role="radiogroup" aria-label="연식 선택">
            <label v-for="y in filteredYears" :key="y" class="crm__radio">
              <input v-model="selectedYear" type="radio" name="crm-year" :value="String(y)" />
              <span class="crm__mark" aria-hidden="true" />
              <span class="crm__radio-label">{{ y }}</span>
            </label>
          </div>
          <p v-if="isEmpty" class="crm__message" role="status">{{ keyword ? "검색 결과가 없습니다." : "선택 가능한 차량 정보가 없습니다." }}</p>
        </template>
      </div>
      <footer class="crm__ft" :class="{ 'has-apply': step === 'year' }">
        <button type="button" class="crm__reset" @click="reset">초기화</button>
        <button v-if="step === 'year'" type="button" class="crm__apply" :disabled="!canApply" @click="applyVehicle">적용하기</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/* 값은 알파 app/assets/css/components/car-review-model-search-modal.css 와 같다 */
.crm { position: fixed; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.2); font-family: inherit; }
.crm__panel { display: flex; flex-direction: column; width: min(412px, calc(100vw - 32px)); height: 812px; max-height: calc(100dvh - 32px); min-height: 0; border-radius: 14px; background: #fff; overflow: hidden; }
.crm__panel:has(.crm__apply) { height: 820px; }
.crm__hd { position: relative; display: flex; align-items: center; flex-shrink: 0; height: 56px; padding: 16px 20px; border-bottom: 1px solid #ebebeb; box-sizing: border-box; }
.crm__title { position: absolute; left: 50%; transform: translateX(-50%); margin: 0; color: #1a1a1a; font-size: 16px; font-weight: 600; line-height: 1.4; text-align: center; }
.crm__icon { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.crm__icon::before { content: ""; position: absolute; width: 44px; height: 44px; }
.crm__icon img { width: 24px; height: 24px; }
.crm__close { margin-left: auto; }
.crm__search { flex-shrink: 0; padding: 16px; }
.crm__search-field { display: flex; align-items: center; gap: 8px; height: 48px; padding: 10px 12px; border-radius: 100px; background: #f4f4f4; box-sizing: border-box; }
.crm__search-field img { flex-shrink: 0; width: 20px; height: 20px; }
.crm__search-field input { width: 100%; min-width: 0; padding: 0; border: 0; outline: 0; background: transparent; color: #1a1a1a; font: inherit; font-size: 16px; font-weight: 500; line-height: 1.4; }
.crm__search-field input::placeholder { color: #9e9e9e; }
.crm__search-field input::-webkit-search-cancel-button { display: none; }
.crm__search-field:focus-within { outline: 2px solid #101010; outline-offset: 2px; }
.crm__list { flex: 1; min-height: 0; padding: 0 8px; overflow-y: auto; overscroll-behavior: contain; }
.crm__section + .crm__section { padding-top: 8px; }
.crm__section h3 { margin: 0; padding: 8px; color: #767676; font-size: 13px; font-weight: 600; line-height: 1.4; }
.crm__item { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 50px; padding: 14px 8px; border: 0; background: transparent; color: #1a1a1a; font: inherit; font-size: 16px; line-height: 1.4; text-align: left; box-sizing: border-box; cursor: pointer; }
.crm__item:hover { background: #f4f4f4; }
.crm__item:focus-visible { outline: 2px solid #101010; outline-offset: -2px; }
.crm__label { display: flex; flex: 1; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.crm__label small { color: #767676; font-size: 12px; }
.crm__logo { display: flex; align-items: center; justify-content: center; flex: 0 0 24px; height: 24px; }
.crm__logo img { width: 24px; height: 24px; object-fit: contain; }
.crm__thumbnail { display: flex; align-items: center; flex: 0 0 54px; height: 28px; }
.crm__thumbnail img { width: 54px; height: 28px; object-fit: cover; }
.crm__next, .crm__chevron { flex-shrink: 0; width: 20px; height: 20px; transform: scaleY(-1); }
.crm__group-name { margin: 0; padding: 14px 8px; color: #1a1a1a; font-size: 16px; line-height: 1.4; }
.crm__toggle { border-bottom: 1px solid #ededed; }
.crm__levels { padding-left: 18px; background: #f4f4f4; }
.crm__classes { padding-left: 18px; border-bottom: 1px solid #ededed; }
.crm__radio { position: relative; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 50px; padding: 14px 8px; box-sizing: border-box; cursor: pointer; }
.crm__radio input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.crm__mark { flex: 0 0 20px; width: 20px; height: 20px; border: 2px solid #d9d9d9; border-radius: 50%; box-sizing: border-box; }
.crm__radio input:checked + .crm__mark { border: 0; background: var(--crm-radio) center / 20px 20px no-repeat; }
.crm__radio input:focus-visible + .crm__mark { outline: 2px solid #101010; outline-offset: 2px; }
.crm__radio-label { color: #1a1a1a; font-size: 16px; font-weight: 400; line-height: 1.4; }
.crm__message { padding: 20px 8px; color: #767676; font-size: 14px; line-height: 1.4; }
.crm__retry { margin-top: 8px; height: 36px; padding: 0 14px; border: 1px solid #dadada; border-radius: 8px; background: #fff; color: #1a1a1a; font: inherit; font-size: 14px; cursor: pointer; }
.crm__ft { display: flex; gap: 8px; flex-shrink: 0; padding: 16px 20px; border-top: 1px solid #f4f4f4; }
.crm__reset { flex: 1; height: 44px; min-height: 44px; border: 1px solid #dadada; border-radius: 8px; background: #fff; color: #1a1a1a; font: inherit; font-size: 16px; cursor: pointer; }
.crm__ft.has-apply .crm__reset { flex: 0 0 118px; height: 52px; min-height: 52px; }
.crm__apply { flex: 1; height: 52px; min-height: 52px; border: 0; border-radius: 8px; background: #222; color: #fff; font: inherit; font-size: 16px; font-weight: 400; cursor: pointer; }
.crm__apply:disabled { opacity: 0.45; cursor: default; }
@media (max-width: 767px) {
  .crm { align-items: flex-end; }
  .crm__panel { width: 100%; max-height: calc(100dvh - 24px); border-radius: 14px 14px 0 0; }
  .crm__ft { padding-bottom: calc(16px + env(safe-area-inset-bottom)); }
}
</style>
