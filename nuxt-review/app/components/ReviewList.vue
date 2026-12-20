<script setup lang="ts">
// 리뷰 목록(동처띠 차량 모임 「懂车分」 탭 실측 2026-11-01):
//   점수판(평균 · 별 · 평가 말 · 참여 수 · 항목 막대 2열) → 순위 줄 → 차종 고르기 · 오너만 보기 → 정렬 알약 → 키워드 알약(펼치기) → 카드 → 「리뷰 쓰기」 떠 있는 버튼
import { computed, ref, watch, onMounted, onBeforeUnmount } from "vue";
import Ico from "./Ico.vue";
import Stars from "./Stars.vue";
import ListHead from "./ListHead.vue";
import Sheet from "./Sheet.vue";
import { IC } from "../lib/icons";
import { asset, site, avatarUrl } from "../lib/site";
import { avg, fmtScore, scoreWord, ymd, ratingCategories, MIN_REVIEWS, type Review } from "../lib/data";
import { R, likeCount, toggle } from "../lib/react";
import { doVote, useReviewFeed, reviewCount } from "../lib/actions";
import { go } from "../lib/route";
import { toast } from "../lib/ui";

const { list: allRef, status, reload } = useReviewFeed();
const all = computed(() => allRef.value);
// 상세에서 뒤로 올 때만 해당 목록의 조건을 복원한다. 스크롤은 route.ts가 담당한다.
type ListState = {
  model: string; trim?: string; trimYear?: number; ownerOnly: boolean; sort: "all" | "new" | "bad" | "like";
  scrollY?: number; tag: string; tagsOpen: boolean; q: string; search?: boolean;
};
const saved: ListState | undefined = window.history.state?.reviewList;
const model = ref(saved?.model ?? "");
const ownerOnly = ref(saved?.ownerOnly ?? false);
const sort = ref<ListState["sort"]>(saved?.sort ?? "all");
const tag = ref(saved?.tag ?? "");
const tagsOpen = ref(saved?.tagsOpen ?? false);
const q = ref(saved?.q ?? "");
const sheet = ref<"" | "model" | "rank">("");

const TAGS: [string, RegExp][] = [
  ["승차감 좋음", /승차감|편안|부드럽/], ["가속 시원함", /가속|힘이|출력/], ["연비 좋음", /연비|전비|효율/], ["공간 넉넉", /공간|트렁크|넉넉/],
  ["조용함", /정숙|조용/], ["핸들링 좋음", /조향|핸들링|코너/], ["옵션 풍부", /옵션|사양|편의/], ["디자인 만족", /디자인|외관|멋/], ["소음 아쉬움", /소음|시끄/], ["가격 아쉬움", /가격|비싸|부담/],
];
const trim = ref(saved?.trim ?? "");
const trimYear = ref(saved?.trimYear);
const year = ref<number>();
const modelRows = computed(() => all.value.filter(r => r.brand + " " + r.model === model.value && r.trim));
const years = computed(() => [...new Set(modelRows.value.map(r => r.year))].sort((a,b) => b-a));
const trims = computed(() => {
  const counts = new Map<string,number>();
  for (const r of modelRows.value) {
    if (r.year === year.value) counts.set(r.trim,(counts.get(r.trim) ?? 0)+1);
  }
  return Array.from(counts, ([name,n]) => ({name,n}));
});
function chooseTrim(value: string) {
  trim.value = value;
  trimYear.value = value ? year.value : undefined;
  sheet.value = "";
}
function chooseModel(value: string) {
  model.value = value;
  chooseTrim("");
}
function openModel() {
  year.value = trimYear.value ?? years.value[0];
  sheet.value = "model";
}
const scope = computed(() => all.value.filter((r) => (!model.value || `${r.brand} ${r.model}` === model.value) && (!trim.value || (r.trim === trim.value && r.year === trimYear.value)) && (!ownerOnly.value || r.owner)));
// Korean prototype only. Count each review once, even with multiple complaint tags.
const criticisms: [string, RegExp][] = [
  ["주행거리 불만", /(?:주행거리|전비|충전)[^.!?\n,]{0,18}(?:줄어|짧아|짧다|부족해|부족하|불안해|불안합|아쉬워|아쉽|불만족|만족스럽지 않)/],
  ["연비 불만", /(?:연비|기름값|주유비)[^.!?\n,]{0,12}(?:나빠|나쁘다|낮아|부담이 (?:커|큽)|아쉽|아쉬워)/],
  ["공간 부족", /(?:공간|트렁크|뒷좌석)[^.!?\n,]{0,12}(?:좁아|좁다|좁습|부족해|부족하)/],
  ["승차감 불만", /(?:승차감|서스펜션)[^.!?\n,]{0,12}(?:딱딱해|딱딱하|불편해|불편하|아쉽|나빠)/],
  ["소음 불만", /(?:소음|풍절음|잡소리)[^.!?\n,]{0,12}(?:심해|심하|큽|크다|거슬|시끄|많아)/],
  ["사양 부족", /(?:옵션|사양|기능)[^.!?\n,]{0,12}(?:부족해|부족하|아쉽|아쉬워|빠져)/],
  ["제동 불만", /(?:브레이크|제동)[^.!?\n,]{0,14}(?:밀려|불안해|불안합|아쉽|적응이 필요)/],
  ["가격 부담", /(?:가격|차값)[^.!?\n,]{0,10}(?:비싸|비쌉|부담이 (?:커|큽)|높아)/],
];
// Match complete Korean endings and exclude negated expressions such as "불편하지 않아요".
function complaintIn(text: string, pattern: RegExp) {
  const re = new RegExp(pattern.source + "[가-힣]*", "g");
  for (const match of text.matchAll(re)) {
    const tail = text.slice(match.index! + match[0].length);
    if (/지$/.test(match[0]) && /^\s*않/.test(tail)) continue;
    if (/(?:불편|부족|불안|부담|아쉽|비싸|짧|심하)[가-힣]*지\s*않/.test(match[0] + tail.slice(0, 4))) continue;
    return match;
  }
}
const bad = computed(() => sort.value === "bad");
const activeTags = computed(() => bad.value ? criticisms : TAGS);
const complaintIndex = computed(() => new Map(scope.value.map(r => {
  const hits = new Map<string, RegExpMatchArray>();
  for (const [label, pattern] of criticisms) {
    const match = complaintIn(r.body, pattern);
    if (match) hits.set(label,match);
  }
  return [r.id,hits] as const;
})));
const tags = computed(() => activeTags.value.map(([t,re]) => ({ t, n:scope.value.filter(r => bad.value ? complaintIndex.value.get(r.id)?.has(t) : re.test(r.body)).length }))
  .filter(x => x.n).sort((a,b) => b.n-a.n));
const hasComplaint = (r: Review) => !!complaintIndex.value.get(r.id)?.size;
const badPct = computed(() => Math.round(100 * scope.value.filter(hasComplaint).length / (scope.value.length || 1)));
const noOwners = computed(() => ownerOnly.value && !scope.value.length && all.value.length > 0);
function excerpt(r: Review) {
  const rules = bad.value ? criticisms.filter(([label]) => !tag.value || label === tag.value) : [];
  for (const [label] of rules) {
    const match = complaintIndex.value.get(r.id)?.get(label);
    if (!match || match.index === undefined) continue;
    const start = Math.max(0,match.index-18);
    return { before:(start ? "…" : "") + r.body.slice(start,match.index), hit:match[0], after:r.body.slice(match.index+match[0].length), offset:match.index };
  }
  return { before:r.body, hit:"", after:"", offset:0 };
}

watch(bad, () => { tag.value = ""; tagsOpen.value = false; });
const list = computed(() => {
  const re = activeTags.value.find(([t]) => t === tag.value)?.[1];
  const k = q.value.replace(/\s/g, "").toLowerCase();
  let xs = scope.value.filter((r) => (!re || (bad.value ? complaintIndex.value.get(r.id)?.has(tag.value) : re.test(r.body))) && (!k || `${r.brand}${r.model}${r.title}${r.body}`.replace(/\s/g, "").toLowerCase().includes(k)));
  if (sort.value === "new") xs = [...xs].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (sort.value === "bad") xs = xs.filter(hasComplaint);
  if (sort.value === "like") xs = [...xs].sort((a, b) => likeCount(b.id,b.likes) - likeCount(a.id,a.likes));
  return xs;
});
const enough = computed(() => scope.value.length >= MIN_REVIEWS);
const score = computed(() => (enough.value ? avg(scope.value.map((r) => r.rating)) : 0));
const bars = computed(() => {
  const m = new Map<string, number[]>();
  for (const r of scope.value) for (const x of r.ratings) m.set(x.label, [...(m.get(x.label) ?? []), x.score]);
  const labels: string[] = Object.values(ratingCategories).map(c => c.label);
  const priority = (s: string) => labels.includes(s) ? labels.indexOf(s) : labels.length;
  return [...m.entries()].sort((a,b) => priority(a[0])-priority(b[0]) || a[0].localeCompare(b[0], "ko")).slice(0, 7).map(([label, xs]) => ({ label, v: avg(xs) }));
});
const nameOf = (r: Review) => r.brand + " " + r.model;
const models = computed(() => {
  const counts = new Map<string, number>();
  for (const r of all.value) counts.set(nameOf(r), (counts.get(nameOf(r)) ?? 0) + 1);
  return Array.from(counts, ([name,n]) => ({ name,n })).sort((a,b) => b.n-a.n);
});
const group = (r: Review) => ["ev","phev","erev"].includes(r.powertrain) ? "전기·플러그인" : "내연·하이브리드";
const priced = (r: Review) => r.owner && r.purchase && r.purchase.price > 0 && Number.isFinite(r.purchase.price);
const comparison = computed(() => {
  if (!model.value) return;
  const sample = scope.value.filter(priced);
  const first = sample[0];
  if (!first || sample.length < MIN_REVIEWS || sample.some(r => group(r) !== group(first))) return;
  const prices = sample.map(r => r.purchase!.price).sort((a,b) => a-b);
  const middle = Math.floor(prices.length / 2);
  const median = (prices[middle]! + prices[Math.floor((prices.length-1)/2)]!) / 2;
  const min = Math.ceil(median * 0.8), max = Math.floor(median * 1.2);
  const buckets = new Map<string,number[]>();
  for (const r of all.value) {
    if (!priced(r) || group(r) !== group(first) || r.purchase!.price < min || r.purchase!.price > max) continue;
    const key = nameOf(r);
    const scores = buckets.get(key) ?? [];
    scores.push(r.rating);
    buckets.set(key,scores);
  }
  const ranked = Array.from(buckets, ([name,s]) => ({name,s})).filter(x => x.s.length >= MIN_REVIEWS)
    .sort((a,b) => avg(b.s)-avg(a.s));
  const match = ranked.find(x => x.name === model.value);
  if (!match || ranked.length < 2) return;
  const rank = 1 + ranked.filter(x => avg(x.s) > avg(match.s)).length;
  return { ranked, rank, mean:avg(ranked.flatMap(x => x.s)), label: min.toLocaleString()+"~"+max.toLocaleString()+"만원 "+group(first) };
});
const hot = (r: Review) => r.commentList.filter(c => !c.parentId && c.likes > 0).sort((a,b) => b.likes-a.likes)[0];
const tagBox = ref<HTMLElement>();
const expandable = ref(false);
function measureTags() {
  const el = tagBox.value;
  if (el) expandable.value = el.scrollHeight > 59;
}
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(measureTags);
  if (tagBox.value) observer.observe(tagBox.value);
  void document.fonts.ready.then(measureTags);
});
// The router restores before an asynchronous feed has any height.
let restoreFrame = 0;
let pendingY = saved?.scrollY;
watch(status, state => {
  if (state !== "ready" || pendingY === undefined) return;
  const y = pendingY;
  pendingY = undefined;
  restoreFrame = requestAnimationFrame(() => window.scrollTo(0,y));
}, { flush:"post" });
onBeforeUnmount(() => { observer?.disconnect(); cancelAnimationFrame(restoreFrame); });
watch(tagBox, (el,prev) => {
  if (prev) observer?.unobserve(prev);
  if (el) observer?.observe(el);
});
watch([tags,status],measureTags,{flush:"post"});
watch([model,trim,trimYear,ownerOnly], () => { tag.value = ""; tagsOpen.value = false; });
function reset() {
  trimYear.value = undefined;
  trim.value = model.value = q.value = tag.value = "";
  ownerOnly.value = tagsOpen.value = false;
  sort.value = "all";
}
const share = async (r: Review) => {
  const url = new URL(`?board=review&view=detail&id=${r.id}`, window.location.href).href;
  try { if (navigator.share) await navigator.share({ title: r.title, url }); else { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); } } catch { /* 취소 */ }
};
const previews = computed(() => new Map(list.value.map(r => [r.id,excerpt(r)] as const)));
const open = (r: Review) => {
  const reviewList: ListState = {
    model: model.value, trim: trim.value, trimYear: trimYear.value, ownerOnly: ownerOnly.value, sort: sort.value,
    tag: tag.value, tagsOpen: tagsOpen.value, q: q.value, scrollY: window.scrollY,
  };
  window.history.replaceState({ ...window.history.state, reviewList }, "");
  go({ board: "review", view: "detail", id: r.id });
  const clip = previews.value.get(r.id);
  if (clip?.hit) window.history.replaceState({ ...window.history.state, complaint: { id:r.id, offset:clip.offset, length:clip.hit.length } }, "");
};
</script>

<template>
  <main class="list">
    <ListHead board="review" :focus-search="saved?.search" :title="model || '차량 리뷰'" :q="q" @update:q="q = $event" />

    <section v-if="status !== 'ready'" class="empty" role="status">
      <p>{{ status === 'loading' ? '리뷰를 불러오는 중이에요' : '리뷰를 불러오지 못했어요' }}</p>
      <button v-if="status === 'failed'" @click="reload">다시 시도</button>
    </section>
    <template v-if="status === 'ready'">
    <section v-if="all.length && !noOwners" class="score">
      <div class="score__main">
        <span class="score__brand">보배<br />점수</span>
        <b class="score__num">{{ score ? score.toFixed(2) : "-" }}</b>
        <div class="score__sub"><template v-if="enough"><Stars :score="score" :size="12" /><span>{{ scoreWord(score) }}</span></template><span v-else>평가 부족</span></div>
        <span class="score__cnt">{{ scope.length.toLocaleString() }}명 평가</span>
      </div>
      <ul v-if="enough" class="score__bars">
        <li v-for="b in bars" :key="b.label"><span>{{ b.label }}</span><b>{{ b.v.toFixed(1) }}</b><i><em :style="{ width: `${(b.v / 5) * 100}%` }" /></i></li>
      </ul>
      <p v-else class="score__few">리뷰가 {{ MIN_REVIEWS }}건 이상 모이면 항목별 점수를 보여 드려요</p>
    </section>
    <div v-if="all.length && !noOwners" class="score__rank">
      <template v-if="comparison">
        <button type="button" @click="sheet = 'rank'">{{ comparison.label }} NO.{{ comparison.rank }} ›</button>
        <button type="button" @click="sheet = 'rank'">동일 가격대 평균 {{ comparison.mean.toFixed(2) }} ›</button>
      </template>
      <button v-else type="button" @click="sheet = 'model'">{{ model ? '가격대 비교 표본 부족 · 차종 변경' : '전체 ' + models.length + '개 차종 · 비교할 차종 선택' }} ›</button>
    </div>

    <div v-if="all.length" class="filters">
      <button type="button" class="filters__model" :class="{ selected:trim }" @click="openModel">{{ trim || model || "전체 차종" }}<i class="tri" /></button>
      <label class="switch"><span>오너만 보기</span><input v-model="ownerOnly" type="checkbox" role="switch" /><i /></label>
    </div>
    <template v-if="all.length && !noOwners">
    <div class="sorts" role="tablist" aria-label="정렬">
      <button v-for="s in ([['all', '전체'], ['new', '최신순'], ['bad', `혹평(${badPct}%)`], ['like', '공감 많은 순']] as const)" :key="s[0]" type="button" role="tab" :aria-selected="sort === s[0]" :class="{ on: sort === s[0] }" @click="sort = s[0]">{{ s[1] }}</button>
    </div>
    <p v-if="sort === 'bad'" class="score-note">시안 기준 · 본문에 불만 표현이 있는 리뷰예요.</p>
    <div ref="tagBox" class="tags" :class="{ open: tagsOpen }">
      <button v-for="x in tags" :key="x.t" type="button" :class="{ on: tag === x.t }" :aria-pressed="tag === x.t" @click="tag = tag === x.t ? '' : x.t">{{ x.t }}({{ x.n }})</button>
    </div>
    <button v-if="expandable" type="button" class="tags__more" :aria-expanded="tagsOpen" @click="tagsOpen = !tagsOpen">{{ tagsOpen ? "접기" : "펼치기" }}<i class="tri" :class="{ up: tagsOpen }" /></button>

    </template>
    <div class="feed">
      <template v-for="(r, i) in list" :key="r.id">
        <article class="rcard" @click="open(r)">
          <header class="rcard__who">
            <img :src="avatarUrl(r.avatar)" alt="" class="rcard__av" />
            <div><b>{{ r.author }}</b><span><img v-if="r.brandLogo" :src="asset(r.brandLogo)" alt="" />{{ r.model }} {{ r.owner ? "오너" : "시승" }}<strong v-if="r.owner && r.ownerVerified === true" class="owner-badge">인증</strong></span></div>
            <button type="button" class="follow" :aria-pressed="!!R.follow[r.author]" :class="{ on: R.follow[r.author] }" @click.stop="toggle('follow', r.author)">{{ R.follow[r.author] ? "팔로잉" : "팔로우" }}</button>
          </header>
          <div class="rcard__score"><Stars :score="r.rating" :size="13" /><b>{{ fmtScore(r.rating) }}</b><span>“{{ scoreWord(r.rating) }}”</span><span>{{ r.year }}년식</span><span v-if="r.owner" class="rcard__own">{{ r.ownership }}</span></div>
          <p class="rcard__body">{{ previews.get(r.id)?.before }}<mark v-if="previews.get(r.id)?.hit">{{ previews.get(r.id)?.hit }}</mark>{{ previews.get(r.id)?.after }}</p>
          <div v-if="r.images.length" class="rcard__imgs" :class="{ single: r.images.length === 1, pair: r.images.length === 2 }">
            <span v-if="r.images.length > 3" class="extra">+{{ r.images.length - 3 }}</span><img v-for="(src, j) in r.images.slice(0, 3)" :key="j" :src="src.startsWith('data:') ? src : asset(src)" alt="" loading="lazy" /></div>
          <time class="rcard__date">{{ ymd(r.publishedAt) }}</time>
          <div v-if="hot(r)" class="rcard__hot"><span><img :src="avatarUrl(hot(r)!.avatar)" alt="" />{{ hot(r)!.author }}</span><p>{{ hot(r)!.body }}</p><Ico :src="IC.like" /></div>
          <footer class="rcard__act" @click.stop>
            <button type="button" @click="share(r)"><Ico :src="IC.share" />공유</button>
            <button type="button" @click="open(r)"><Ico :src="IC.comment" />{{ reviewCount(r) || "댓글" }}</button>
            <span class="vote">
              <button type="button" :class="{ on: R.like[r.id] === 1 }" :aria-pressed="R.like[r.id] === 1" @click="doVote('review', r.id, 1)"><Ico :src="IC.like" />공감 <template v-if="likeCount(r.id, r.likes)">{{ likeCount(r.id, r.likes) }}</template></button>
              <button type="button" :class="{ on: R.like[r.id] === -1 }" :aria-pressed="R.like[r.id] === -1" aria-label="비공감" @click="doVote('review', r.id, -1)"><Ico :src="IC.dislike" /></button>
            </span>
          </footer>
        </article>
      </template>
      <div v-if="!list.length && (noOwners || !all.length)" class="review-empty" role="status">
        <svg viewBox="0 0 144 130" width="144" height="130" aria-hidden="true">
          <ellipse cx="72" cy="115" rx="60" ry="9" fill="#eeeef2"/>
          <path d="M18 65 73 45 127 65 72 86Z" fill="#887655"/>
          <path d="M32 67V44L45 26H95L110 44V67Z" fill="#ffca34"/>
          <path d="M40 44 50 31H90L101 44Z" fill="#474b58"/>
          <circle cx="46" cy="56" r="6" fill="white"/><circle cx="95" cy="56" r="6" fill="white"/>
          <path d="M18 65 72 84V122L22 102Z" fill="#ead7af"/><path d="M72 84 127 65 123 102 72 122Z" fill="#c8ae7e"/>
          <path d="M18 65 72 84 56 98 3 78ZM72 84 127 65 141 78 88 98Z" fill="#fae8c6"/>
        </svg>
        <p>{{ noOwners ? '아직 오너 리뷰가 없어요' : '아직 등록된 리뷰가 없어요' }}</p>
        <button v-if="noOwners" type="button" @click="ownerOnly = false">오너만 보기 해제</button>
      </div>
      <div v-else-if="!list.length" class="empty">
        <p>{{ all.length ? '조건에 맞는 리뷰가 없어요' : '아직 등록된 리뷰가 없어요' }}</p>
        <button v-if="all.length" @click="reset">조건 초기화</button>
      </div>
      <p v-else class="feed__end">더 이상 리뷰가 없어요</p>
    </div>

    </template>
    <button type="button" class="fab" @click="go({ board: 'review', view: 'write' })"><Ico :src="IC.edit" />리뷰 쓰기</button>

    <Sheet v-if="sheet === 'model'" title="차종 선택" full @close="sheet = ''">
      <template v-if="model && years.length">
        <button class="opt" :class="{ on:!trim }" @click="chooseTrim('')">{{ model }} 전체 트림</button>
        <div class="year-tabs" aria-label="연식">
          <button v-for="y in years" :key="y" :aria-pressed="year === y" @click="year = y">{{ y }}</button>
        </div>
        <button v-for="t in trims" :key="t.name" class="opt trim-opt" :class="{ on:trim === t.name && trimYear === year }" @click="chooseTrim(t.name)">{{ t.name }}<small>리뷰 {{ t.n }}개</small></button>
        <h3 class="other-model">다른 차종 선택</h3>
      </template>
      <button type="button" class="opt" :class="{ on: !model }" @click="chooseModel('')">전체 차종<span>{{ all.length }}</span></button>
      <button v-for="m in models" :key="m.name" type="button" class="opt" :class="{ on: model === m.name }" @click="chooseModel(m.name)">{{ m.name }}<span>{{ m.n }}</span></button>
    </Sheet>
    <Sheet v-if="sheet === 'rank' && comparison" title="동일 가격대 순위" @close="sheet = ''">
      <p class="basis">선택한 차종의 구매가 중앙값 ±20% · 같은 동력 그룹 · 차종별 3건 이상 · 시안 기준</p>
      <button v-for="m in comparison.ranked" :key="m.name" type="button" class="opt opt--rank" :class="{ on: model === m.name }" @click="chooseModel(m.name)"><em>{{ 1 + comparison.ranked.filter(x => avg(x.s) > avg(m.s)).length }}</em>{{ m.name }}<span>{{ avg(m.s).toFixed(2) }}</span></button>
    </Sheet>
  </main>
</template>

<style scoped>
.review-empty { text-align:center; min-height:55dvh; padding-top:clamp(80px,22dvh,200px); color:#343741; font-size:14px; background:white; }
.review-empty p { margin:22px 0 0; }
.review-empty button { min-height:44px; color:#1552a4; }
.rcard__body mark { color:inherit; font-weight:700; background:#ffedba; }
.tags button.on { color:#253753; background:#eaf2ff; border-color:#eaf2ff; }
.score-note { margin:0 12px 10px; color:#646b77; font-size:12px; }
.filters__model { max-width:calc(100% - 136px); min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; text-align:left; }
.filters__model.selected { color:#a95100; }
.switch { flex:none; min-height:40px; }
.switch input:checked + i { background:#ffca28; }
.switch input:focus-visible + i { outline:2px solid #1552a4; }
.year-tabs { display:flex; overflow-x:auto; padding:0 12px; border-top:1px solid #eee; }
.year-tabs button { flex:none; min-width:60px; height:44px; color:#515665; }
.year-tabs button[aria-pressed="true"] { font-weight:700; color:#17181b; border-bottom:3px solid; }
.trim-opt { display:grid; gap:6px; padding-block:14px; overflow-wrap:anywhere; }
.trim-opt small { color:#666e7a; }
.other-model { padding:16px; font-size:14px; background:#f6f7fa; }
.owner-badge { margin-left: 4px; padding: 1px 4px; border-radius: 4px; color: #1552a4; background: #edf5ff; font-size: 12px; }
.score:has(.score__bars) { grid-template-columns: minmax(96px, 28%) minmax(0, 1fr); padding: 12px; background: #f8f9fc; }
.score__main { column-gap: 4px; }
.score__bars { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(4, 18px); column-gap: 8px; }
.score__bars li:nth-child(n) { grid-column: auto; grid-template-columns: auto auto minmax(8px,1fr); margin: 0; gap: 3px; }
.score__bars li span { letter-spacing: -.04em; }
.score__bars li:nth-child(n+5) { grid-column:auto; margin-left:0; }
.score__bars i { height: 4px; }
.filters { height: 40px; }
.sorts { padding-block: 12px; }
.sorts button { height: 28px; padding-inline: 12px; }
.list { background:#fff; }
.score:has(.score__bars) { margin-inline:12px; padding:12px 6px; background:#fcfcfe; border-radius:6px; }
.score__rank { gap:6px; flex-wrap:wrap; padding:6px 12px 4px; }
.score__rank button { min-height:28px; font-size:12px; }
.tags__more { min-height:40px; height:40px; }
.feed { padding-inline:8px; background:white; }
.rcard { margin:0; border-radius:0; padding:8px 0 6px; border-bottom:1px solid #eceef2; }
.rcard__who { margin-inline:16px; min-height:42px; grid-template-columns:32px minmax(0,1fr) auto; gap:8px; }
.rcard__who b,.rcard__who span { overflow-wrap:anywhere; }
.rcard__who span { flex-wrap:wrap; }
.rcard__score { margin:6px 15px 0; font-size:12px; }
.rcard__date { margin:12px 16px 0; line-height:16px; font-size:12px; }
.rcard__who .follow { color:#a95400; background:transparent; min-height:40px; }
.rcard__who .follow.on { color:#646b77; }
.rcard__body { font-size:16px; line-height:25.33px; overflow-wrap:anywhere; }
/* 384px reference: 324px strip, a separate 171×113 frame for one image. */
.rcard__imgs { position:relative; margin:12px 15px 0; width:min(324px, calc(100% - 30px)); gap:2px; border-radius:4px; }
.rcard__imgs img { aspect-ratio:4/3; }
.rcard__imgs.pair { grid-template-columns:repeat(2,minmax(0,1fr)); }
.rcard__imgs.single { grid-template-columns:1fr; width:min(171px, calc(100% - 30px)); }
.rcard__imgs.single img { aspect-ratio:171/113; }
.extra { position:absolute; inset:0 0 0 auto; width:calc((100% - 4px)/3); display:grid; place-items:center; background:#0006; color:#fff; font-size:16px; font-weight:600; }
.rcard__act { min-height:40px; height:auto; margin-inline:12px; gap:16px; flex-wrap:wrap; font-size:13px; }
.rcard__act .vote { height:26px; background:#fff6d9; }
.rcard__act .vote button { min-width:40px; min-height:40px !important; }
.fab { background:#fc3; color:#17181b; height:48px; min-width:145px; justify-content:center; border-radius:24px; box-shadow:0 4px 12px #3925001a; }
.basis,.empty button { padding:12px 16px; font-size:14px; }
.empty button { color:#2658a4; }
</style>
