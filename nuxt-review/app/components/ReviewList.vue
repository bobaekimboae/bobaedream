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
  model: string; ownerOnly: boolean; sort: "all" | "new" | "bad" | "like";
  tag: string; tagsOpen: boolean; q: string; search?: boolean;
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
const scope = computed(() => all.value.filter((r) => (!model.value || `${r.brand} ${r.model}` === model.value) && (!ownerOnly.value || r.owner)));
const tags = computed(() => TAGS.map(([t, re]) => ({ t, n: scope.value.filter((r) => re.test(r.body)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n));
const badPct = computed(() => Math.round((scope.value.filter((r) => r.rating < 3.5).length / (scope.value.length || 1)) * 100));
const list = computed(() => {
  const re = TAGS.find(([t]) => t === tag.value)?.[1];
  const k = q.value.replace(/\s/g, "").toLowerCase();
  let xs = scope.value.filter((r) => (!re || re.test(r.body)) && (!k || `${r.brand}${r.model}${r.title}${r.body}`.replace(/\s/g, "").toLowerCase().includes(k)));
  if (sort.value === "new") xs = [...xs].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (sort.value === "bad") xs = xs.filter((r) => r.rating < 3.5);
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
onBeforeUnmount(() => observer?.disconnect());
watch(tagBox, (el,prev) => {
  if (prev) observer?.unobserve(prev);
  if (el) observer?.observe(el);
});
watch([tags,status],measureTags,{flush:"post"});
watch([model,ownerOnly], () => { tag.value = ""; tagsOpen.value = false; });
function reset() {
  model.value = q.value = tag.value = "";
  ownerOnly.value = tagsOpen.value = false;
  sort.value = "all";
}
const share = async (r: Review) => {
  const url = new URL(`?board=review&view=detail&id=${r.id}`, window.location.href).href;
  try { if (navigator.share) await navigator.share({ title: r.title, url }); else { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); } } catch { /* 취소 */ }
};
const open = (r: Review) => {
  const reviewList: ListState = {
    model: model.value, ownerOnly: ownerOnly.value, sort: sort.value,
    tag: tag.value, tagsOpen: tagsOpen.value, q: q.value,
  };
  window.history.replaceState({ ...window.history.state, reviewList }, "");
  go({ board: "review", view: "detail", id: r.id });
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
    <section class="score">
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
    <div class="score__rank">
      <template v-if="comparison">
        <button type="button" @click="sheet = 'rank'">{{ comparison.label }} NO.{{ comparison.rank }} ›</button>
        <button type="button" @click="sheet = 'rank'">동일 가격대 평균 {{ comparison.mean.toFixed(2) }} ›</button>
      </template>
      <button v-else type="button" @click="sheet = 'model'">{{ model ? '가격대 비교 표본 부족 · 차종 변경' : '전체 ' + models.length + '개 차종 · 비교할 차종 선택' }} ›</button>
    </div>

    <div class="filters">
      <button type="button" class="filters__model" @click="sheet = 'model'">{{ model || "전체 차종" }}<i class="tri" /></button>
      <label class="switch"><span>오너만 보기</span><input v-model="ownerOnly" type="checkbox" role="switch" /><i /></label>
    </div>
    <div class="sorts" role="tablist" aria-label="정렬">
      <button v-for="s in ([['all', '전체'], ['new', '최신순'], ['bad', `혹평(${badPct}%)`], ['like', '공감 많은 순']] as const)" :key="s[0]" type="button" role="tab" :aria-selected="sort === s[0]" :class="{ on: sort === s[0] }" @click="sort = s[0]">{{ s[1] }}</button>
    </div>
    <div ref="tagBox" class="tags" :class="{ open: tagsOpen }">
      <button v-for="x in tags" :key="x.t" type="button" :class="{ on: tag === x.t }" :aria-pressed="tag === x.t" @click="tag = tag === x.t ? '' : x.t">{{ x.t }}({{ x.n }})</button>
    </div>
    <button v-if="expandable" type="button" class="tags__more" :aria-expanded="tagsOpen" @click="tagsOpen = !tagsOpen">{{ tagsOpen ? "접기" : "펼치기" }}<i class="tri" :class="{ up: tagsOpen }" /></button>

    <div class="feed">
      <template v-for="(r, i) in list" :key="r.id">
        <article class="rcard" @click="open(r)">
          <header class="rcard__who">
            <img :src="avatarUrl(r.avatar)" alt="" class="rcard__av" />
            <div><b>{{ r.author }}</b><span><img v-if="r.brandLogo" :src="asset(r.brandLogo)" alt="" />{{ r.model }} {{ r.owner ? "오너" : "시승" }}<strong v-if="r.owner && r.ownerVerified === true" class="owner-badge">인증</strong></span></div>
            <button type="button" class="follow" :class="{ on: R.follow[r.author] }" @click.stop="toggle('follow', r.author)">{{ R.follow[r.author] ? "팔로잉" : "팔로우" }}</button>
          </header>
          <div class="rcard__score"><Stars :score="r.rating" :size="13" /><b>{{ fmtScore(r.rating) }}</b><span>“{{ scoreWord(r.rating) }}”</span><span>{{ r.year }}년식</span><span v-if="r.owner" class="rcard__own">{{ r.ownership }}</span></div>
          <p class="rcard__body">{{ r.body }}</p>
          <div v-if="r.images.length" class="rcard__imgs" :class="{ single: r.images.length === 1 }">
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
      <div v-if="!list.length" class="empty">
        <p>{{ all.length ? '조건에 맞는 리뷰가 없어요' : '아직 등록된 리뷰가 없어요' }}</p>
        <button v-if="all.length" @click="reset">조건 초기화</button>
      </div>
      <p v-else class="feed__end">더 이상 리뷰가 없어요</p>
    </div>

    </template>
    <button type="button" class="fab" @click="go({ board: 'review', view: 'write' })"><Ico :src="IC.edit" />리뷰 쓰기</button>

    <Sheet v-if="sheet === 'model'" title="차종 선택" @close="sheet = ''">
      <button type="button" class="opt" :class="{ on: !model }" @click="model = ''; sheet = ''">전체 차종<span>{{ all.length }}</span></button>
      <button v-for="m in models" :key="m.name" type="button" class="opt" :class="{ on: model === m.name }" @click="model = m.name; sheet = ''">{{ m.name }}<span>{{ m.n }}</span></button>
    </Sheet>
    <Sheet v-if="sheet === 'rank' && comparison" title="동일 가격대 순위" @close="sheet = ''">
      <p class="basis">선택한 차종의 구매가 중앙값 ±20% · 같은 동력 그룹 · 차종별 3건 이상 · 시안 기준</p>
      <button v-for="m in comparison.ranked" :key="m.name" type="button" class="opt opt--rank" :class="{ on: model === m.name }" @click="model = m.name; sheet = ''"><em>{{ 1 + comparison.ranked.filter(x => avg(x.s) > avg(m.s)).length }}</em>{{ m.name }}<span>{{ avg(m.s).toFixed(2) }}</span></button>
    </Sheet>
  </main>
</template>

<style scoped>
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
.rcard__who { min-height:42px; }
.rcard__who .follow { color:#b75700; background:transparent; }
.rcard__body { font-size:16px; line-height:25px; }
.rcard__imgs { position:relative; }
.rcard__imgs.single img { aspect-ratio:1; }
.extra { position:absolute; right:6px; bottom:6px; background:#000a; color:#fff; padding:4px 7px; border-radius:4px; }
.rcard__act { min-height:36px; }
.fab { background:#fc3; color:#17181b; height:48px; min-width:145px; justify-content:center; border-radius:24px; box-shadow:0 4px 12px #3925001a; }
.basis,.empty button { padding:12px 16px; font-size:14px; }
.empty button { color:#2658a4; }
</style>
