<script setup lang="ts">
// 전체 화면, 머리 뒤로 = 한 단계 앞으로, 첫 단계에서 뒤로 = 닫기. Esc도 같다.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRuntimeConfig } from "#app";
import gradeFuels from "../data/review-powertrains.json";
import images from "../data/review-photos.json";
import Ico from "./Ico.vue";
import { IC } from "../lib/icons";
import { asset } from "../lib/site";
import { carModels, type CarModel } from "../lib/data";

const p = defineProps<{ title: string; initialQuery?: string }>();
const emit = defineEmits<{ close: []; pick: [CarModel] }>();

const all = carModels();

type Item = { id: string; name: string }
type Group = Item & { makeId: string }
type Grade = Item & { levelId: string; years: number[] }
type Generation = Item & { groupId: string; period: string; grades: Grade[] }
type Catalog = Record<string, [string, string, string, [string, string, string, string, number[]][]]>
const base = useRuntimeConfig().app.baseURL;
let requestId = 0;
const makers = ref<Item[]>([]);
const models = ref<Group[]>([]);
const catalog = ref<Catalog>();
const busy = ref(false);
const failed = ref(false);
const step = ref(1);
const maker = ref<Item>();
const group = ref<Group>();
const generation = ref<Generation>();
const grade = ref<Grade>();
const brand = computed(() => maker.value?.name ?? "");
async function read<T>(file: string): Promise<T> {
  const res = await fetch(base + "review-catalog/" + file);
  if (!res.ok) throw new Error("catalog");
  return res.json();
}
async function load(item?: Item) {
  const current = ++requestId;
  busy.value = true;
  failed.value = false;
  try {
    if (item) {
      const data = await read<Catalog>(item.id + ".json");
      if (current === requestId) catalog.value = data;
    } else {
      const data = await read<{makers: [string,string][]; groups: [string,string,string][]}>("index.json");
      makers.value = data.makers.map(([id,name]) => ({ id,name }));
      models.value = data.groups.map(([id,makeId,name]) => ({ id,makeId,name }));
    }
  } catch { if (current === requestId) failed.value = true; }
  finally { if (current === requestId) busy.value = false; }
}
const q = ref(p.initialQuery ?? "");
const year = ref("");
const root = ref<HTMLElement | null>(null);

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const BASE: Record<string, string> = { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" };
const initial = (s: string) => {
  const c = s.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) { const ch = CHO[Math.floor((c - 0xac00) / 588)]!; return BASE[ch] ?? ch; }
  return s[0]!.toUpperCase();
};
const brands = computed(() => makers.value.map(m => ({
  ...m, brand: m.name, logo: all.find(c => c.brand === m.name)?.brandLogo ?? "",
})).sort((a,b) => a.brand.localeCompare(b.brand, "ko")));
const groups = computed(() => {
  const g = new Map<string, typeof brands.value>();
  for (const b of brands.value) { const k = initial(b.brand); g.set(k, [...(g.get(k) ?? []), b]); }
  const order = (k: string) => (/[ㄱ-ㅎ]/.test(k) ? `0${k}` : `1${k}`);
  return [...g.entries()].sort((a, b) => order(a[0]).localeCompare(order(b[0]), "ko"));
});
const makerById = computed(() => new Map(makers.value.map(m => [m.id, m])));
const photos: Record<string, {brand:string; model:string; photo:string}> = images;
const hot = computed(() => Object.entries(photos).reverse()
  .filter(([,c],i,arr) => arr.findIndex(([,x]) => x.brand === c.brand && x.model === c.model) === i)
  .slice(0,6).map(([id,c]) => ({id,...c})));
const results = computed(() => {
  const k = q.value.replace(/\s/g, "").toLowerCase();
  if (!k) return [];
  return models.value.filter(g => (makerById.value.get(g.makeId)?.name + g.name).replace(/\s/g,"").toLowerCase().includes(k)).slice(0, 30);
});
function selectGroup(g: Group) {
  const b = makerById.value.get(g.makeId);
  if (!b) return;
  if (maker.value?.id !== b.id) pickBrand(b);
  group.value = g;
  move(3);
}
const seriesList = computed(() => models.value.filter(m => m.makeId === maker.value?.id));
const generations = computed<Generation[]>(() => Object.entries(catalog.value ?? {}).flatMap(([id,[groupId,name,period,rows]]) =>
  groupId !== group.value?.id ? [] : [{id,groupId,name,period,grades:rows.map(([levelId,id,level,label,years]) =>
    ({levelId,id,name:[level,label].filter(Boolean).join(" "),years}))}]).reverse());
const grades = computed(() => generation.value?.grades ?? []);
const visibleYears = computed(() => grade.value?.years ?? []);
const headTitle = computed(() => [p.title, "모델 선택", "세부모델 선택", "등급 선택", "연식 선택"][step.value - 1]);
function move(n: number) {
  step.value = n;
  if (root.value) root.value.scrollTop = 0;
}
function pickBrand(b: Item) {
  maker.value = b;
  catalog.value = undefined;
  move(2);
  void load(b);
}
function back() {
  if (step.value === 1) return emit("close");
  if (step.value === 2) { requestId++; busy.value = false; maker.value = undefined; failed.value = false; }
  move(step.value - 1);
}
const valid = computed(() => !!year.value && grade.value?.years.includes(Number(year.value)));
function confirmYear() {
  const g = grade.value, model = generation.value;
  if (!g || !model || !valid.value) return;
  const key = [model.id, g.levelId, g.id].join(":");
  const fuel = (gradeFuels as Record<string, string>)[key];
  const label = model.name + " " + g.name;
  // The catalog groups plug-in variants under hybrid. Preserve explicit subtypes.
  const powertrain = fuel === "ev" ? "ev"
    : /EREV|연장형/i.test(label) ? "erev"
    : /PHEV|플러그인/i.test(label) ? "phev"
    : fuel === "hybrid" || fuel === "ice" ? fuel
    : /하이브리드|HEV/i.test(label) ? "hybrid"
    : /전기|일렉트릭|(?:^|[^a-z])EV(?:[0-9]|[^a-z]|$)/i.test(label) ? "ev" : "ice";
  const art = all.find(c => c.brand === brand.value && c.model === group.value?.name);
  emit("pick", {id:model.id, brand:brand.value, model:model.name, trim:year.value+" "+g.name, powertrain,
    brandLogo:art?.brandLogo ?? "", photo:photos[model.id]?.photo ?? "", groupId:group.value?.id, levelId:g.levelId, gradeId:g.id, modelYear:Number(year.value), makerId:maker.value?.id});
}
const jump = (k: string) => root.value?.querySelector(`[data-ini="${k}"]`)?.scrollIntoView({ block: "start" });

const onKey = (e: KeyboardEvent) => e.key === "Escape" && back();
let prev = "";
onMounted(async () => {
  document.addEventListener("keydown", onKey);
  void load();
  prev = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  await nextTick();
  root.value?.querySelector<HTMLElement>(".picker__back")?.focus({ preventScroll: true });
});
onBeforeUnmount(() => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; });
</script>

<template>
  <div ref="root" class="picker" role="dialog" aria-modal="true" :aria-label="headTitle">
    <header class="picker__head">
      <button type="button" class="picker__back" aria-label="뒤로" @click="back"><Ico :src="IC.back" /></button>
      <h2>{{ headTitle }}</h2>
    </header>

    <p v-if="busy" class="picker__none" role="status">차량 목록을 불러오는 중이에요</p>
    <button v-else-if="failed" class="picker__brand" @click="load(maker)">목록 다시 불러오기</button>
    <div v-else-if="step === 1" class="picker__body">
      <label class="picker__search">
        <Ico :src="IC.search" />
        <input v-model="q" type="search" enterkeyhint="search" placeholder="브랜드 · 모델 이름으로 찾기" aria-label="차량 검색" />
        <button v-if="q" type="button" class="picker__clear" aria-label="검색어 지우기" @click="q = ''"><Ico :src="IC.clear" /></button>
      </label>
      <ul v-if="q" class="picker__results">
        <li v-for="c in results" :key="c.id"><button type="button" @click="selectGroup(c)"><b>{{ makerById.get(c.makeId)?.name }} {{ c.name }}</b></button></li>
        <li v-if="!results.length" class="picker__none">「{{ q }}」에 맞는 차가 없어요</li>
      </ul>
      <template v-else>
        <div class="picker__hot">
          <button v-for="c in hot" :key="c.id" type="button" @click="q = c.brand + ' ' + c.model">
            <img :src="asset(c.photo)" alt="" loading="lazy" /><span>{{ c.model }}</span>
          </button>
        </div>
        <div v-for="[k, list] in groups" :key="k" class="picker__group" :data-ini="k">
          <h3>{{ k }}</h3>
          <button v-for="b in list" :key="b.brand" type="button" class="picker__brand" @click="pickBrand(b)">
            <span class="picker__logo"><img v-if="b.logo" :src="asset(b.logo)" alt="" loading="lazy" /></span>{{ b.brand }}
          </button>
        </div>
        <nav class="picker__index" aria-label="초성 색인">
          <button v-for="[k] in groups" :key="k" type="button" @click="jump(k)">{{ k }}</button>
        </nav>
      </template>
    </div>


    <div v-else class="picker__body">
      <p class="picker__crumb">{{ brand }} {{ step > 2 ? group?.name : '' }} {{ step > 3 ? generation?.name : '' }} {{ step > 4 ? grade?.name : '' }}</p>
      <template v-if="step === 2">
        <button v-for="s in seriesList" :key="s.id" type="button" class="picker__trim" @click="selectGroup(s)"><b>{{ s.name }}</b></button>
      </template>
      <template v-else-if="step === 3">
        <button v-for="s in generations" :key="s.id" type="button" class="picker__series" @click="generation = s; move(4)">
          <img v-if="photos[s.id]" :src="asset(photos[s.id]!.photo)" alt="" loading="lazy" />
          <span v-else class="picker__noimg" aria-hidden="true" />
          <span><b>{{ s.name }}</b><small>{{ s.period }}</small></span>
        </button>
      </template>
      <template v-else-if="step === 4">
        <button v-for="s in grades" :key="s.id" type="button" class="picker__trim picker__grade" @click="grade = s; year = ''; move(5)">
          <b>{{ s.name }}</b>
          <small>{{ s.years.length === 1 ? s.years[0] + '년' : s.years.length + '개 연식' }}</small>
        </button>
      </template>
      <form v-else class="year-form" @submit.prevent="confirmYear">
        <fieldset>
          <legend class="visually-hidden">연식 선택</legend>
          <label v-for="y in visibleYears" :key="y">
            <input v-model="year" type="radio" name="model-year" :value="String(y)" /><span>{{ y }}년</span>
          </label>
        </fieldset>
        <button type="submit" :disabled="!valid">적용하기</button>
      </form>
      <p v-if="(step === 2 && !seriesList.length) || (step === 3 && !generations.length) || (step === 4 && !grades.length)" class="picker__none">등록된 선택지가 없어요</p>
    </div>
  </div>
</template>
<style scoped>
/* 1080px 원본에서 상태 표시줄을 제외한 384px 기준. */
.picker__head { height:44px; color:#20242d; }
.picker__head h2 { font-size:18px; line-height:24px; font-weight:700; }
.picker__back { width:44px; height:44px; margin-left:5px; }
.picker__search { height:32px; margin:4px 16px; padding:0 8px; }
.picker__search input { font-size:14px; }
.picker__hot { padding:8px 30px 20px 10px; gap:8px 0; border:0; }
.picker__hot button { min-width:0; min-height:86px; grid-template-rows:56px auto; align-content:start; gap:0; }
.picker__hot img { width:84px; height:56px; max-width:100%; }
.picker__hot span { max-width:100%; line-height:16px; overflow-wrap:anywhere; }
.picker__group { scroll-margin-top:44px; }
.picker__group h3 { height:24px; padding:4px 15px; line-height:16px; }
.picker__brand { height:60px; padding-left:15px; gap:15px; font-size:15px; line-height:20px; }
.picker__logo { width:40px; height:40px; flex:none; }
.picker__logo img { max-width:40px; max-height:40px; }
.picker__index { max-height:calc(100dvh - 116px); overflow-y:auto; }
.picker__index button { flex:none; }
.picker__series, .picker__trim { min-width:0; overflow-wrap:anywhere; min-height:60px; align-content:center; }
.picker__series { min-height:82px; grid-template-columns:96px minmax(0,1fr); }
.picker__series img, .picker__noimg { width:96px; height:60px; }
.picker__series b, .picker__trim b { font-size:16px; font-weight:500; line-height:22px; }
.picker__series small, .picker__grade small { display:block; font-size:12px; line-height:20px; color:var(--sub); }
.picker__grade { min-height:82px; gap:8px; }
.picker__grade small { background:var(--fill); justify-self:start; padding:0 6px; border-radius:3px; }
.picker__crumb { margin:0; border:0; min-height:40px; padding:10px 16px; font-size:14px; line-height:20px; overflow-wrap:anywhere; white-space:normal; background:var(--fill); }
.year-form { display:grid; gap:24px; padding:0 16px 24px; }
.year-form fieldset { display:flex; flex-wrap:wrap; gap:4px; margin:0; padding:0; border:0; min-width:0; }
.visually-hidden { position:absolute; width:1px; height:1px; clip-path:inset(50%); }
.year-form input { position:absolute; inset:0; opacity:0; width:100%; height:100%; cursor:pointer; }
.year-form label { position:relative; cursor:pointer; }
.year-form span { display:block; min-width:64px; text-align:center; font-size:16px; line-height:40px; }
.year-form input:focus-visible + span { outline:2px solid currentColor; }
.year-form input:checked + span { font-weight:700; }
.year-form input:checked + span::after { content:''; position:absolute; bottom:2px; left:calc(50% - 8px); width:16px; height:3px; background:currentColor; }
.year-form button { min-height:48px; padding:0 12px; border-radius:8px; background:var(--text); color:white; }
.year-form button:disabled { opacity:.4; }
</style>
