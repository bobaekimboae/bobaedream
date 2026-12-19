<script setup lang="ts">
// 리뷰 쓰기(동처띠 懂车分 작성 화면 실측 2026-11-01): 노출 안내 띠 → 차량 선택 → (오너) 구매 정보 → 종합 평점 → 3줄 평가 → 대표 사진.
// 2026-12-18: 총평 30자 → 3줄(좋은 점·아쉬운 점·한 줄 총평)+장단점 칩. 긴 리뷰는 안 쓰고 짧은 평을 따로 떼면 저조하다는 조사 결론(시트 「게시판 종류별 판단」 리뷰 행).
// 평가 항목은 동력 방식에 따라 바뀐다(전기 = 주행감 · 주행거리·전비 + 더 보기 2개, 내연 = 동력·핸들링 · 연비).
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import Ico from "./Ico.vue";
import WriteHead from "./WriteHead.vue";
import images from "../data/review-photos.json";
import CarPicker from "./CarPicker.vue";
import StarInput from "./StarInput.vue";
import Sheet from "./Sheet.vue";
import { IC } from "../lib/icons";
import { asset } from "../lib/site";
import { ratingCategories, ratingComment, ratingProfiles, SIDO, avg, segmentAverage, segmentOf, eunNeun, type CarModel, type RatingCategoryId, type Review } from "../lib/data";
import { api } from "../lib/api/client";
import type { ReviewInput } from "../lib/api/contract";
import { ask, toast } from "../lib/ui";
import { back, replace, setLeaveGuard, type Kind } from "../lib/route";
import { useReviews } from "../lib/actions";

const emit = defineEmits<{ switch: [Kind] }>();
const LINE_MIN = 2;
const LINE_MAX = 80;
const PROS = ["연비가 좋아요", "승차감이 편해요", "실내가 넓어요", "조용해요", "디자인이 좋아요", "옵션이 많아요"];
const CONS = ["연비가 아쉬워요", "승차감이 딱딱해요", "뒷좌석이 좁아요", "소음이 있어요", "가격이 비싸요", "잔고장이 있어요"];
const GOOD = 300;

const car = ref<CarModel | null>(null);
const picker = ref(false);
const initialQuery = ref("");
// 차를 고르기 전 보여 주는 추천 차종 3대(동처띠 「为您推荐以下车系」). 사진이 있는 모델을 앞에서부터.
const recommended = Object.entries(images).reverse()
  .filter(([,c],i,arr) => arr.findIndex(([,x]) => x.brand === c.brand && x.model === c.model) === i)
  .slice(0,3).map(([id,c]) => ({id,...c}));
const owner = ref(false);
const buy = reactive({ month: "", city: "", price: "", paid: "", metric: "" });
const scores = reactive<Record<string, number>>({});
const more = ref(false);
const body = ref("");
const pros = ref("");
const cons = ref("");
const line = ref("");
const longOpen = ref(false);
const photo = ref("");
const sheet = ref<"" | "month" | "city" | "rule" | "tip">("");
const tried = ref(false);
const bodyEl = ref<HTMLTextAreaElement | null>(null);

const profile = computed(() => ratingProfiles[car.value?.powertrain ?? "ev"]);
/* 차를 고르기 전에는 동력원과 상관없는 공통 4항목만 보인다(동력·주행거리 항목은 차를 고른 뒤). */
const COMMON: RatingCategoryId[] = ["exterior", "interior", "space", "features"];
const required = computed<RatingCategoryId[]>(() => (car.value ? profile.value.required : COMMON));
const optional = computed<RatingCategoryId[]>(() => (car.value ? profile.value.optional : []));
const shownOptional = computed(() => (more.value ? optional.value : []));
// 종합 = 점수를 준 필수 항목의 평균(동처띠 「선택한 필수 항목의 평균」). 선택 항목·안 고른 항목은 넣지 않는다.
const average = computed(() => {
  const xs = required.value.map((k) => scores[k]).filter((v): v is number => !!v);
  return avg(xs);
});
const n = (v: string) => [...v.trim()].length;
const lineMissing = computed(() => ([["pros", pros.value], ["cons", cons.value], ["line", line.value]] as const).filter(([, v]) => n(v) < LINE_MIN).map(([k]) => k));
const composed = computed(() => [`좋은 점: ${pros.value.trim()}`, `아쉬운 점: ${cons.value.trim()}`, `총평: ${line.value.trim()}`, body.value.trim()].filter((x) => x && !/: $/.test(x)).join("\n"));
const len = computed(() => n(pros.value) + n(cons.value) + n(line.value) + n(body.value));
const toggleChip = (key: "pros" | "cons", chip: string) => {
  const field = key === "pros" ? pros : cons;
  const parts = field.value.split(",").map((x) => x.trim()).filter(Boolean);
  const i = parts.indexOf(chip);
  if (i >= 0) parts.splice(i, 1); else parts.push(chip);
  field.value = parts.join(", ").slice(0, LINE_MAX);
};
const hasChip = (field: string, chip: string) => field.split(",").map((x) => x.trim()).includes(chip);
const missingStars = computed(() => required.value.filter((k) => !scores[k]));
const ownerMissing = computed(() => (owner.value ? (["month", "city", "price", "metric"] as const).filter((k) => !buy[k]) : []));
const dirty = computed(() => Boolean(car.value || len.value || Object.keys(scores).length || photo.value));

const MONTHS = (() => {
  const out: string[] = [];
  const d = new Date();
  for (let i = 0; i < 36; i += 1) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, "0")}`); }
  return out;
})();

const onPick = async (c: CarModel) => {
  picker.value = false;
  initialQuery.value = "";
  const previous = car.value;
  if (previous) {
    if (previous.id === c.id && previous.gradeId === c.gradeId && previous.trim === c.trim) return;
    // AskDialog resolves true on Escape and backdrop. Keep that path non-destructive.
    const keep = await ask("차량을 변경할까요?", "초기화", "취소", {
      sub: "구매 정보·별점·글·사진이 초기화돼요.",
    });
    if (keep) return;
    clearTimeout(saveT);
    owner.value = more.value = tried.value = longOpen.value = false;
    Object.assign(buy, { month: "", city: "", price: "", paid: "", metric: "" });
    for (const k of Object.keys(scores)) delete scores[k];
    body.value = pros.value = cons.value = line.value = photo.value = "";
  }
  car.value = c;
};
const onPhoto = (e: Event) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) return toast("사진은 8MB까지 올릴 수 있어요");
  const r = new FileReader();
  r.onload = () => (photo.value = String(r.result || ""));
  r.readAsDataURL(f);
};
const num = (v: string, dec: number) => {
  const [a, b] = v.replace(/[^\d.]/g, "").split(".");
  return b === undefined ? a ?? "" : `${a}.${b.slice(0, dec)}`;
};

type DraftBody = { car: CarModel; owner: boolean; buy: typeof buy; scores: Record<string, number>; more: boolean; body: string; pros?: string; cons?: string; line?: string };
const snapshot = (): DraftBody => ({ car: car.value!, owner: owner.value, buy: { ...buy }, scores: { ...scores }, more: more.value, body: body.value, pros: pros.value, cons: cons.value, line: line.value });
const restore = (d: DraftBody) => {
  car.value = d.car; owner.value = d.owner; Object.assign(buy, d.buy); Object.assign(scores, d.scores); more.value = d.more; body.value = d.body; pros.value = d.pros ?? ""; cons.value = d.cons ?? ""; line.value = d.line ?? ""; longOpen.value = Boolean(d.body);
};
/** 임시저장(원본: 차종마다 초안을 두고, 다시 들어오면 「○○ 리뷰 초안을 불러올까요?」): 차를 고른 뒤 바뀔 때마다 0.8초 뒤 저장 */
let saveT: ReturnType<typeof setTimeout> | undefined;
const saveDraft = () => { if (car.value) void api.saveDraft("review", car.value.id, `${car.value.brand} ${car.value.model}`, snapshot()); };
watch([car, owner, buy, scores, more, body, pros, cons, line], () => { clearTimeout(saveT); saveT = setTimeout(saveDraft, 800); }, { deep: true });

const allReviews = useReviews();
const benchmark = computed(() => (car.value ? segmentAverage(allReviews.value, segmentOf(car.value.brand, car.value.model)) : null));

const post = async () => {
  tried.value = true;
  if (!car.value) { picker.value = true; return toast("차량을 먼저 골라 주세요"); }
  if (ownerMissing.value.length) return toast("구매 정보를 모두 채워 주세요");
  if (missingStars.value.length) return toast("필수 항목에 별점을 매겨 주세요");
  if (lineMissing.value.length) { const label = { pros: "좋은 점", cons: "아쉬운 점", line: "한 줄 총평" }[lineMissing.value[0]!]; return toast(`${label}을 써 주세요`); }
  const c = car.value;
  const ratingKeys = [...required.value, ...shownOptional.value].filter((k) => scores[k]);
  const input: ReviewInput = {
    model_id: c.id, owner: owner.value, body: composed.value, ratings: Object.fromEntries(ratingKeys.map((k) => [k, scores[k]!])),
    purchase: owner.value ? { month: buy.month, city: buy.city, price: Number(buy.price), paid: buy.paid ? Number(buy.paid) : null, metric: Number(buy.metric) } : null,
  };
  const r: Review = {
    id: `u${Date.now()}`, modelId: c.id, brand: c.brand, model: c.model, trim: c.trim, year: c.modelYear ?? Number(c.trim.match(/^(\d{4})/)?.[1] ?? 0),
    powertrain: c.powertrain, brandLogo: c.brandLogo, title: `${c.brand} ${c.model} 리뷰`, body: input.body, author: "나", avatar: "avatar-01.svg",
    publishedAt: new Date().toISOString(), images: photo.value ? [photo.value] : [], views: 0, comments: 0, likes: 0, rating: Number(average.value.toFixed(2)),
    ratings: ratingKeys.map((k) => ({ label: ratingCategories[k].label, score: scores[k]! })),
    owner: owner.value, ownership: owner.value ? "보유 1개월 미만" : "시승 리뷰", location: buy.city || "", benchmark: "",
    purchase: owner.value ? { month: buy.month, price: Number(buy.price), city: buy.city, metric: `${buy.metric}${profile.value.ownerMetric.unit}` } : null, commentList: [], mine: true,
  };
  try {
    const saved = await api.createReview(input, r);
    clearTimeout(saveT);
    await api.deleteDraft("review");
    setLeaveGuard(null);
    toast("리뷰를 등록했어요");
    replace({ board: "review", view: "detail", id: saved.id });
  } catch (e) { toast((e as Error).message || "등록하지 못했어요"); }
};

/** 닫기: 3줄이 덜 찼으면 「N줄만 더 쓰면 등록돼요. 그만 쓸까요?」, 그만 쓰면 임시저장하고 나간다 */
const leave = () => { clearTimeout(saveT); saveDraft(); setLeaveGuard(null); if (car.value) toast("임시저장했어요"); back(); };
const close = async () => {
  if (!dirty.value) return back();
  if (!lineMissing.value.length) return leave();
  const stay = await ask(`${lineMissing.value.length}줄만 더 쓰면 등록돼요. 그만 쓸까요?`, "그만 쓰기", "계속 쓰기");
  if (!stay) leave();
};
onMounted(async () => {
  setLeaveGuard(() => { if (!dirty.value) return true; void close(); return false; });
  const d = await api.getDraft<DraftBody>("review");
  if (!d) return;
  const load = await ask(`${d.model_name} 리뷰 임시저장이 있어요. 불러올까요?`, "불러오지 않기", "불러오기");
  if (load) restore(d.payload); else await api.deleteDraft("review");
});
onBeforeUnmount(() => { setLeaveGuard(null); clearTimeout(saveT); });
</script>

<template>
  <main class="write">
    <WriteHead kind="review" :picked="Boolean(car)" :can-post="true" @close="close" @post="post" @switch="emit('switch', $event)" />

    <div class="exposure" aria-label="노출 안내">
      <span class="exposure__tip">300자 넘게 쓰면 더 많이 노출돼요</span>
      <div class="exposure__track"><i class="exposure__car" :style="{ left: `${Math.min(100, (len / GOOD) * 100) * 0.9}%`, '--src': `url('${IC.car}')` }" /><b :style="{ width: `${Math.min(100, (len / GOOD) * 100)}%` }" /><em class="exposure__dot exposure__dot--a" /><em class="exposure__dot exposure__dot--b" /></div>
      <div class="exposure__labels"><span>등록하면 베스트 후보가 돼요</span><span>베스트 리뷰가 되면 더 많이 노출돼요</span></div>
    </div>

    <section class="wcard" :class="{ 'is-miss': tried && !car }">
      <template v-if="!car">
        <h2 class="wcard__t">차량 선택<i>*</i></h2>
        <button type="button" class="addcar" @click="picker = true"><Ico :src="IC.add" /><span>차량 추가</span></button>
      </template>
      <template v-else>
        <button type="button" class="carsel" @click="picker = true">
          <span class="carsel__txt"><b>{{ car.brand }} {{ car.model }}<i class="carsel__tri" /></b><span>{{ car.trim }}</span></span>
          <img v-if="car.photo" :src="asset(car.photo)" alt="" />
        </button>
        <label class="ownerchk">
          <input v-model="owner" type="checkbox" /><span class="ownerchk__box" aria-hidden="true"><Ico :src="IC.check" /></span>
          <b>오너예요</b><em>구매 정보를 쓰면 베스트 리뷰 후보가 돼요</em>
        </label>
        <div v-if="owner" class="buy">
          <button type="button" class="buy__row" :class="{ 'is-miss': tried && !buy.month }" @click="sheet = 'month'"><span>출고 시기<i>*</i></span><em :class="{ ph: !buy.month }">{{ buy.month || "출고한 달을 골라 주세요" }}</em><Ico :src="IC.chevron" class="buy__arr" /></button>
          <button type="button" class="buy__row" :class="{ 'is-miss': tried && !buy.city }" @click="sheet = 'city'"><span>구매 지역<i>*</i></span><em :class="{ ph: !buy.city }">{{ buy.city || "차를 산 지역을 골라 주세요" }}</em><Ico :src="IC.chevron" class="buy__arr" /></button>
          <label class="buy__row" :class="{ 'is-miss': tried && !buy.price }"><span>차량 가격<i>*</i></span><input :value="buy.price" inputmode="numeric" placeholder="숫자만 입력" aria-label="차량 가격(만원)" @input="buy.price = num(($event.target as HTMLInputElement).value, 0)" /><u>만원</u></label>
          <label class="buy__row"><span>실구매가</span><input :value="buy.paid" inputmode="numeric" placeholder="등록비 포함, 선택" aria-label="실구매가(만원)" @input="buy.paid = num(($event.target as HTMLInputElement).value, 0)" /><u>만원</u></label>
          <label class="buy__row" :class="{ 'is-miss': tried && !buy.metric }"><span>{{ profile.ownerMetric.label }}<i>*</i></span><input :value="buy.metric" inputmode="decimal" :placeholder="profile.ownerMetric.placeholder" :aria-label="`${profile.ownerMetric.label}(${profile.ownerMetric.unit})`" @input="buy.metric = num(($event.target as HTMLInputElement).value, 1)" /><u>{{ profile.ownerMetric.unit }}</u></label>
        </div>
      </template>
    </section>
    <section v-if="!car && recommended.length" class="wcard reco">
      <p class="reco__t">이런 차는 어떠세요</p>
      <div class="reco__row">
        <button v-for="c in recommended" :key="c.id" type="button" @click="initialQuery = c.brand + ' ' + c.model; picker = true"><img :src="asset(c.photo)" alt="" loading="lazy" /><span>{{ c.model }}</span></button>
      </div>
    </section>

    <section class="wcard rate is-ui-b">
      <div class="rate__head">
        <h2>종합 평점<b v-if="average" class="rate__avg">{{ average.toFixed(2) }}<small>점</small></b></h2>
        <button type="button" class="rate__rule" @click="sheet = 'rule'"><Ico :src="IC.help" />평점 기준</button>
      </div>
      <p v-if="benchmark" class="rate__bench">{{ car!.model }}{{ eunNeun(car!.model) }} {{ benchmark.segment }}에서 리뷰 {{ benchmark.n }}건 평균 <b>{{ benchmark.score.toFixed(2) }}</b>점이에요. 참고해 주세요.</p>
      <div v-for="k in [...required, ...shownOptional]" :key="k" class="rate__row" :class="{ 'is-miss': tried && required.includes(k) && !scores[k], 'is-off': !car }">
        <span class="rate__label">{{ ratingCategories[k].label }}<i v-if="required.includes(k)">*</i></span>
        <span v-if="scores[k]" class="rate__word" aria-live="polite">{{ ratingComment(k, scores[k]!).korean }}</span>
        <StarInput :model-value="scores[k] ?? 0" :label="ratingCategories[k].label" :disabled="!car" @update:model-value="scores[k] = $event" @blocked="toast('차량을 먼저 골라 주세요'); picker = true" />
      </div>
      <button v-if="optional.length" type="button" class="rate__more" :aria-expanded="more" @click="more = !more">{{ more ? "평가 항목 접기" : "평가 항목 더 보기" }}<i :class="{ up: more }" /></button>
    </section>

    <section class="wcard opinion" :class="{ 'is-miss': tried && lineMissing.length }">
      <h2 class="wcard__t">3줄 평가<i>*</i></h2>
      <label class="three" :class="{ 'is-miss': tried && lineMissing.includes('pros') }">
        <span class="three__k">좋은 점</span>
        <input v-model="pros" :maxlength="LINE_MAX" placeholder="이 차의 좋은 점 한 줄" aria-label="좋은 점" />
      </label>
      <div class="three__chips" role="group" aria-label="좋은 점 빠르게 넣기"><button v-for="c in PROS" :key="c" type="button" :aria-pressed="hasChip(pros, c)" @click="toggleChip('pros', c)">{{ c }}</button></div>
      <label class="three" :class="{ 'is-miss': tried && lineMissing.includes('cons') }">
        <span class="three__k">아쉬운 점</span>
        <input v-model="cons" :maxlength="LINE_MAX" placeholder="아쉬운 점 한 줄" aria-label="아쉬운 점" />
      </label>
      <div class="three__chips" role="group" aria-label="아쉬운 점 빠르게 넣기"><button v-for="c in CONS" :key="c" type="button" :aria-pressed="hasChip(cons, c)" @click="toggleChip('cons', c)">{{ c }}</button></div>
      <label class="three" :class="{ 'is-miss': tried && lineMissing.includes('line') }">
        <span class="three__k">한 줄 총평</span>
        <input v-model="line" :maxlength="LINE_MAX" placeholder="한마디로 이 차는?" aria-label="한 줄 총평" />
      </label>
      <button v-if="!longOpen" type="button" class="three__more" @click="longOpen = true">더 자세히 쓰기(선택)</button>
      <textarea v-else ref="bodyEl" v-model="body" maxlength="5000" aria-label="자세한 리뷰(선택)" placeholder="산 이유, 비교한 차, 4.5점 넘게 또는 3점 아래로 준 이유를 써 주세요." />
      <div class="opinion__foot">
        <span v-if="lineMissing.length"><b>{{ lineMissing.length }}</b>줄만 더 쓰면 등록돼요</span>
        <span v-else-if="len < GOOD">자세히 쓰기로 <b>{{ GOOD - len }}</b>자 더 쓰면 더 많이 노출돼요</span>
        <span v-else>베스트 리뷰 후보가 될 수 있어요</span>
        <button type="button" class="opinion__tip" @click="sheet = 'tip'"><Ico :src="IC.help" />베스트 리뷰 팁</button>
      </div>
    </section>

    <section class="wcard cover">
      <div v-if="photo" class="cover__img"><img :src="photo" alt="대표 사진" /><button type="button" aria-label="대표 사진 빼기" @click="photo = ''"><Ico :src="IC.remove" /></button></div>
      <label v-else class="cover__add"><input type="file" accept="image/*" @change="onPhoto" /><Ico :src="IC.add" /><span>대표 사진 추가</span></label>
    </section>

    <CarPicker v-if="picker" title="제조사 선택" :initial-query="initialQuery" @close="initialQuery = ''; picker = false" @pick="onPick" />

    <Sheet v-if="sheet === 'month'" title="출고 시기" @close="sheet = ''">
      <button v-for="m in MONTHS" :key="m" type="button" class="opt" :class="{ on: buy.month === m }" @click="buy.month = m; sheet = ''">{{ m.replace('.', '년 ') }}월<Ico v-if="buy.month === m" :src="IC.check" /></button>
    </Sheet>
    <Sheet v-if="sheet === 'city'" title="구매 지역" @close="sheet = ''">
      <div class="opt-grid"><button v-for="c in SIDO" :key="c" type="button" :class="{ on: buy.city === c }" @click="buy.city = c; sheet = ''">{{ c }}</button></div>
    </Sheet>
    <Sheet v-if="sheet === 'rule'" title="평점 기준" @close="sheet = ''">
      <div class="doc">
        <p>별 하나를 왼쪽 반, 오른쪽 반으로 나눠 0.5점부터 5점까지 매길 수 있어요.</p>
        <p v-for="(w, i) in ['1점 이하 · 매우 아쉬움', '2점 이하 · 아쉬움', '3점 이하 · 보통', '4점 이하 · 만족', '4.5점 이상 · 아주 만족']" :key="i">{{ w }}</p>
        <p>평점 옆 문구는 항목마다 달라요. 예: 외관 5점 「디자인 완성도 최고」.</p>
      </div>
    </Sheet>
    <Sheet v-if="sheet === 'tip'" title="베스트 리뷰 팁" @close="sheet = ''">
      <div class="doc">
        <p>1. 차를 산 이유와 비교했던 차를 써 주세요.</p>
        <p>2. 4.5점 넘게 또는 3점 아래로 준 항목은 겪은 일로 설명해 주세요.</p>
        <p>3. 실제 연비·주행거리, 정비 비용처럼 숫자가 있으면 좋아요.</p>
        <p>4. 직접 찍은 사진을 대표 사진으로 올려 주세요.</p>
        <p>300자를 넘기면 더 많이 노출되고, 구매 정보를 채우면 베스트 리뷰 후보가 돼요.</p>
      </div>
    </Sheet>
  </main>
</template>

<style scoped>
.write .addcar { height:80px; }
.write .reco__t { font-size:14px; }
.rate.is-ui-b .rate__row {
  display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center;
}
.rate.is-ui-b .star-in { grid-column:2; grid-row:1; }
.rate.is-ui-b .rate__word {
  grid-column:1 / -1; grid-row:2; justify-self:end; margin:0; padding:0;
  white-space:normal; overflow-wrap:anywhere; font-size:14px; color:#606370;
}
.rate.is-ui-b .rate__word::before { display:none; }
.rate.is-ui-b .rate__row:has(.rate__word) { grid-template-rows:44px auto; }
</style>

<style scoped>
.rate.is-ui-b .rate__row:not(:has(.rate__word)) {
  display:flex; padding:0; min-height:44px;
}
</style>
