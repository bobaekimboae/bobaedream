<script setup lang="ts">
// 차량 고르기(동처띠 「3步选车」 구조 · 엔카 기준표 전체): 브랜드(검색 · 많이 고르는 차 · 초성 색인) → 모델(사진 목록) → 세부모델 탭 + 연료별 등급.
// 자료: public/encar/index.json(제조사 62 · 모델 662 · 세부모델 1255), 등급은 제조사를 고를 때 encar/m/<번호>.json 을 받는다.
// 다시 만들기: python3 nuxt-review/scripts/build-encar-catalog.py
// 전체 화면, 머리 뒤로 = 한 단계 앞으로, 첫 단계에서 뒤로 = 닫기. Esc도 같다.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRuntimeConfig } from "#app";
import Ico from "./Ico.vue";
import { IC } from "../lib/icons";
import { asset } from "../lib/site";
import { ptLabel, type CarModel, type Powertrain } from "../lib/data";

type Gen = { k: string; n: string; c: string; y: [string, string]; s: boolean; p: string };
type Group = { k: string; n: string; p: string; l: number; g: Gen[] };
type Make = { k: string; n: string; o: string; pop: boolean; logo: string; f: string; groups: Group[] };
type Trims = Record<string, [string, [string, string[], Powertrain][]][]>;

const p = defineProps<{ title: string }>();
const emit = defineEmits<{ close: []; pick: [CarModel] }>();

const base = (useRuntimeConfig().app.baseURL || "/").replace(/\/?$/, "/");
const makes = ref<Make[]>([]);
const failed = ref(false);
const trimsCache = new Map<string, Trims>();
const trims = ref<Trims | null>(null);

const step = ref<1 | 2 | 3>(1);
const make = ref<Make | null>(null);
const group = ref<Group | null>(null);
const gen = ref<Gen | null>(null);
const q = ref("");
const root = ref<HTMLElement | null>(null);

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const BASE: Record<string, string> = { ㄲ: "ㄱ", ㄸ: "ㄷ", ㅃ: "ㅂ", ㅆ: "ㅅ", ㅉ: "ㅈ" };
const initial = (s: string) => {
  const c = s.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) { const ch = CHO[Math.floor((c - 0xac00) / 588)]!; return BASE[ch] ?? ch; }
  return /[a-z]/i.test(s[0] ?? "") ? s[0]!.toUpperCase() : "#";
};
const groups = computed(() => {
  const g = new Map<string, Make[]>();
  for (const m of makes.value) { if (m.o === "국산") continue; const k = initial(m.n); g.set(k, [...(g.get(k) ?? []), m]); }
  const order = (k: string) => (/[ㄱ-ㅎ]/.test(k) ? `0${k}` : k === "#" ? "2" : `1${k}`);
  return [...g.entries()].map(([k, l]) => [k, l.sort((a, b) => a.n.localeCompare(b.n, "ko"))] as const).sort((a, b) => order(a[0]).localeCompare(order(b[0]), "ko"));
});
const domestic = computed(() => makes.value.filter((m) => m.o === "국산"));
/** 많이 고르는 차: 매물이 많은 모델 중 그림이 있는 것 6개 */
const hot = computed(() => makes.value.flatMap((m) => m.groups.filter((g) => g.p).map((g) => ({ m, g }))).sort((a, b) => b.g.l - a.g.l).slice(0, 6));
const norm = (s: string) => s.replace(/[\s\-·()]/g, "").toLowerCase();
/** 검색: 브랜드 · 모델 · 세부모델(코드 포함) 이름. 세부모델이 맞으면 그 세부모델로 바로 간다 */
const results = computed(() => {
  const k = norm(q.value);
  if (!k) return [];
  const out: { m: Make; g: Group; gen: Gen | null; label: string; sub: string }[] = [];
  for (const m of makes.value) for (const g of m.groups) {
    const hit = norm(m.n + g.n).includes(k) || norm(g.n).includes(k);
    if (hit) out.push({ m, g, gen: null, label: `${m.n} ${g.n}`, sub: `세부모델 ${g.g.length}개` });
    else for (const x of g.g) if (norm(x.n + x.c).includes(k)) out.push({ m, g, gen: x, label: `${m.n} ${x.n}`, sub: years(x) });
    if (out.length >= 40) return out;
  }
  return out;
});
/** 세부모델 출시 연도(「25.06」 → 2025, 「98.03」 → 1998) */
const startYear = (x: Gen) => { const yy = Number(x.y[0]?.slice(0, 2)); if (!x.y[0] || Number.isNaN(yy)) return undefined; return yy <= new Date().getFullYear() % 100 ? 2000 + yy : 1900 + yy; };
const years = (x: Gen) => (x.y[0] ? `${x.y[0]}~${x.s ? "현재" : x.y[1]}` : "");
const genPhoto = computed(() => gen.value?.p || group.value?.p || "");
const fuels = computed(() => (gen.value && trims.value ? trims.value[gen.value.k] ?? [] : []));

const loadTrims = async (m: Make) => {
  trims.value = trimsCache.get(m.f) ?? null;
  if (trims.value) return;
  try {
    const t = (await (await fetch(`${base}encar/m/${m.f}`)).json()) as Trims;
    trimsCache.set(m.f, t);
    if (make.value === m) trims.value = t;
  } catch { failed.value = true; }
};
const headTitle = computed(() => (step.value === 1 ? p.title : step.value === 2 ? "모델 선택" : "등급 선택"));
const pickMake = (m: Make) => { make.value = m; step.value = 2; void loadTrims(m); root.value?.scrollTo?.(0, 0); };
const pickGroup = (g: Group, x?: Gen | null) => { group.value = g; gen.value = x ?? g.g[0] ?? null; step.value = 3; root.value?.scrollTo?.(0, 0); };
const goResult = (r: { m: Make; g: Group; gen: Gen | null }) => { q.value = ""; make.value = r.m; void loadTrims(r.m); pickGroup(r.g, r.gen); };
const pick = (pt: Powertrain, trim: string) => {
  const m = make.value!, g = group.value!, x = gen.value!;
  emit("pick", {
    id: `${x.k}|${trim}`, brand: m.n, model: g.n, trim: trim ? `${x.n} ${trim}` : x.n, powertrain: pt, brandLogo: m.logo,
    photo: genPhoto.value, year: startYear(x),
  });
};
/** 세부모델만 고르기(등급 모름): 첫 연료의 첫 등급 동력원을 쓴다 */
const pickGenOnly = () => pick(fuels.value[0]?.[1][0]?.[2] ?? "ice", "");
const pickHot = (h: { m: Make; g: Group }) => { make.value = h.m; void loadTrims(h.m); pickGroup(h.g); };
const back = () => { if (step.value === 1) emit("close"); else step.value = (step.value - 1) as 1 | 2; };
const jump = (k: string) => root.value?.querySelector(`[data-ini="${k}"]`)?.scrollIntoView({ block: "start" });

const onKey = (e: KeyboardEvent) => e.key === "Escape" && back();
let prev = "";
onMounted(async () => {
  document.addEventListener("keydown", onKey);
  prev = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  try { makes.value = ((await (await fetch(`${base}encar/index.json`)).json()) as { makes: Make[] }).makes; } catch { failed.value = true; }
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

    <div v-if="step === 1" class="picker__body">
      <label class="picker__search">
        <Ico :src="IC.search" />
        <input v-model="q" type="search" enterkeyhint="search" placeholder="브랜드 · 모델 · 세부모델 이름으로 찾기" aria-label="차량 검색" />
        <button v-if="q" type="button" class="picker__clear" aria-label="검색어 지우기" @click="q = ''"><Ico :src="IC.clear" /></button>
      </label>
      <p v-if="failed" class="picker__none">차량 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
      <p v-else-if="!makes.length" class="picker__none">차량 목록을 불러오는 중이에요</p>
      <ul v-else-if="q" class="picker__results">
        <li v-for="r in results" :key="r.g.k + (r.gen?.k ?? '')"><button type="button" @click="goResult(r)"><b>{{ r.label }}</b><span>{{ r.sub }}</span></button></li>
        <li v-if="!results.length" class="picker__none">「{{ q }}」에 맞는 차가 없어요</li>
      </ul>
      <template v-else>
        <div class="picker__hot">
          <button v-for="h in hot" :key="h.g.k" type="button" @click="pickHot(h)">
            <img :src="asset(h.g.p)" alt="" loading="lazy" /><span>{{ h.g.n }}</span>
          </button>
        </div>
        <div class="picker__group" data-ini="국산">
          <h3>국산</h3>
          <button v-for="m in domestic" :key="m.k" type="button" class="picker__brand" @click="pickMake(m)">
            <span class="picker__logo"><img :src="asset(m.logo)" alt="" loading="lazy" /></span>{{ m.n }}
          </button>
        </div>
        <div v-for="[k, list] in groups" :key="k" class="picker__group" :data-ini="k">
          <h3>{{ k === "#" ? "기타" : k }}</h3>
          <button v-for="m in list" :key="m.k" type="button" class="picker__brand" @click="pickMake(m)">
            <span class="picker__logo"><img :src="asset(m.logo)" alt="" loading="lazy" /></span>{{ m.n }}
          </button>
        </div>
        <nav class="picker__index" aria-label="초성 색인">
          <button type="button" @click="jump('국산')">국</button>
          <button v-for="[k] in groups" :key="k" type="button" @click="jump(k)">{{ k }}</button>
        </nav>
      </template>
    </div>

    <div v-else-if="step === 2 && make" class="picker__body">
      <p class="picker__crumb">{{ make.n }} · 모델 {{ make.groups.length }}개</p>
      <button v-for="g in make.groups" :key="g.k" type="button" class="picker__series" @click="pickGroup(g)">
        <img v-if="g.p" :src="asset(g.p)" alt="" loading="lazy" /><span v-else class="picker__noimg"><Ico :src="IC.car" /></span>
        <span class="picker__sname">{{ g.n }}<small>세부모델 {{ g.g.length }}개</small></span>
      </button>
    </div>

    <div v-else-if="make && group" class="picker__body picker__body--trim">
      <div class="picker__years picker__gens" role="tablist" aria-label="세부모델">
        <button v-for="x in group.g" :key="x.k" type="button" role="tab" :aria-selected="gen?.k === x.k" :class="{ on: gen?.k === x.k }" @click="gen = x">
          {{ x.n }}<small>{{ years(x) }}</small>
        </button>
      </div>
      <div v-if="gen" class="picker__gencard">
        <img v-if="genPhoto" :src="asset(genPhoto)" alt="" /><span v-else class="picker__noimg"><Ico :src="IC.car" /></span>
        <span><b>{{ make.n }} {{ gen.n }}</b><small>{{ [gen.c, years(gen), gen.s ? "판매 중" : ""].filter(Boolean).join(" · ") }}</small></span>
      </div>
      <p v-if="!trims && !failed" class="picker__none">등급을 불러오는 중이에요</p>
      <template v-else>
        <button type="button" class="picker__trim picker__trim--all" @click="pickGenOnly"><b>등급은 모르겠어요 · {{ gen?.n }} 전체</b></button>
        <section v-for="[fuel, grades] in fuels" :key="fuel">
          <h3 class="picker__tg">{{ fuel }}</h3>
          <template v-for="[grade, subs, pt] in grades" :key="grade">
            <button v-if="!subs.length" type="button" class="picker__trim" @click="pick(pt, grade)">
              <b>{{ grade }}</b><span class="picker__tag">{{ ptLabel[pt] }}</span>
            </button>
            <button v-for="s in subs" v-else :key="s" type="button" class="picker__trim" @click="pick(pt, `${grade} ${s}`)">
              <b>{{ grade }} <em>{{ s }}</em></b><span class="picker__tag">{{ ptLabel[pt] }}</span>
            </button>
          </template>
        </section>
      </template>
    </div>
  </div>
</template>
