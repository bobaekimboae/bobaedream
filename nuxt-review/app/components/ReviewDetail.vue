<script setup lang="ts">
// 리뷰 상세(동처띠 실측): 어두운 머리 · 작성자 · 팔로우 → 어두운 점수판(평가 차종 · 별 · 점수 · 평가 말, 차종 줄, 항목 점수 4열)
// → 작성일 → 보유 기간 상자(구매 시기 · 차량 가격 · 구매 지역 · 실연비) → 본문 → 사진 → 댓글 → 아래 고정 막대.
// 스크롤하면 머리가 흰색으로 바뀌고 작성자 이름이 머리에 붙는다(원본 상세 머리 동작).
import { nextTick, computed, onBeforeUnmount, onMounted, ref } from "vue";
import Sheet from "./Sheet.vue";
import Ico from "./Ico.vue";
import Stars from "./Stars.vue";
import Comments from "./Comments.vue";
import DetailBar from "./DetailBar.vue";
import { IC } from "../lib/icons";
import { asset, site, avatarUrl } from "../lib/site";
import { fmtScore, scoreWord, ymd } from "../lib/data";
import { R, toggle, likeCount } from "../lib/react";
import { back, go, replace } from "../lib/route";
import { ask, toast } from "../lib/ui";
import { api, apiMode, ApiError } from "../lib/api/client";
import type { Review, Comment } from "../lib/data";
import { useReviews, reviewCount } from "../lib/actions";

const p = defineProps<{ id: string }>();
const list = useReviews();
const r = ref<Review>();
const vehicleOpen = ref(false);
const highlighted = ref<HTMLElement>();
const body = computed(() => {
  const text = r.value?.body ?? "";
  const span = window.history.state?.complaint;
  if (span?.id !== p.id || !Number.isInteger(span.offset) || !Number.isInteger(span.length)
    || span.offset < 0 || span.length <= 0 || span.offset + span.length > text.length) {
    return { before:text, hit:"", after:"" };
  }
  const end = span.offset + span.length;
  return { before:text.slice(0,span.offset), hit:text.slice(span.offset,end), after:text.slice(end) };
});
const phase = ref<"loading" | "ready" | "failed">("loading");
async function loadDetail() {
  phase.value = "loading";
  try {
    r.value = apiMode === "mock" ? list.value.find(x => x.id === p.id) : await api.getReview(p.id);
    phase.value = "ready";
    await nextTick();
    if (highlighted.value && highlighted.value.getBoundingClientRect().bottom > window.innerHeight - 60) {
      highlighted.value.scrollIntoView({ block:"start" });
    }
  } catch (e) {
    phase.value = e instanceof ApiError && e.status === 404 ? "ready" : "failed";
  }
}
void loadDetail();
function added(c: Comment) {
  if (!r.value || r.value.commentList.some(x => x.id === c.id)) return;
  r.value.commentList.unshift(c);
  r.value.comments++;
}
function removed(id: string) {
  if (!r.value) return;
  r.value.commentList = r.value.commentList.filter(c => c.id !== id);
  r.value.comments = Math.max(0, r.value.comments - 1);
}
const related = computed(() => {
  const current = r.value;
  if (!current) return [];
  return list.value.filter(x => x.id !== current.id && x.brand === current.brand && x.model === current.model)
    .sort((a,b) => b.likes - a.likes).slice(0,3);
});
function browse(search = false) {
  go({ board: "review", view: "list" });
  const name = r.value ? r.value.brand + " " + r.value.model : "";
  window.history.replaceState({ ...window.history.state, reviewList: search ? { search: true } : { model: name } }, "");
}
const cmts = ref<InstanceType<typeof Comments> | null>(null);
const solid = ref(false);
const onScroll = () => (solid.value = window.scrollY > 140);
onMounted(() => window.addEventListener("scroll", onScroll, { passive: true }));
onBeforeUnmount(() => window.removeEventListener("scroll", onScroll));
/** 점수판 4열에 맞춘 짧은 이름(원본 外观 · 内饰 · 空间 · 配置 · 驾驶感受 · 续航能耗) */
const gallery = ref<HTMLDialogElement | null>(null);
const selected = ref(0);
function openPhoto(i: number) {
  selected.value = i;
  gallery.value?.showModal();
}
const img = (s: string) => (s.startsWith("data:") ? s : asset(s));
const share = async () => {
  try { if (navigator.share) await navigator.share({ title: r.value?.title, url: window.location.href }); else { await navigator.clipboard.writeText(window.location.href); toast("링크를 복사했어요"); } } catch { /* 취소 */ }
};
const del = async () => {
  if (!r.value) return;
  const keep = await ask("이 리뷰를 지울까요?", "지우기", "그대로 두기");
  if (!keep) { await api.deletePost("review", r.value.id); toast("리뷰를 지웠어요"); replace({ board: "review", view: "list" }); }
};
</script>

<template>
  <main v-if="phase !== 'ready'" class="gone" role="status">
    <p>{{ phase === 'loading' ? '리뷰를 불러오는 중이에요' : '리뷰를 불러오지 못했어요' }}</p>
    <button v-if="phase === 'failed'" @click="loadDetail">다시 시도</button>
  </main>
  <main v-else-if="r" class="rdet">
    <header class="rdet__head" :class="{ solid }">
      <button type="button" class="hicon" aria-label="뒤로" @click="back"><Ico :src="IC.back" /></button>
      <span v-if="solid" class="rdet__mini"><img :src="avatarUrl(r.avatar)" alt="" /><span><b>{{ r.author }}</b><small>{{ r.model }} {{ r.owner ? "오너" : "시승" }}</small></span></span>
      <button v-if="solid && !(r.can?.delete ?? r.mine)" class="follow" :aria-pressed="!!R.follow[r.author]" @click="toggle('follow', r.author)">{{ R.follow[r.author] ? "팔로잉" : "+ 팔로우" }}</button>
      <span class="sp" />
      <button type="button" class="hicon" aria-label="게시판 검색" @click="browse(true)"><Ico :src="IC.search" /></button>
      <button type="button" class="hicon" aria-label="공유" @click="share"><Ico :src="IC.share" /></button>
    </header>

    <section class="rdet__dark">
      <div class="rdet__who">
        <img :src="avatarUrl(r.avatar)" alt="" />
        <div><b>{{ r.author }}</b><span>{{ r.model }} {{ r.owner ? "오너" : "시승" }}<template v-if="r.location"> · {{ r.location }}</template></span></div>
        <button v-if="r.can?.delete ?? r.mine" type="button" class="rdet__del" @click="del">삭제</button>
        <button v-else type="button" class="follow follow--dark" :aria-pressed="!!R.follow[r.author]" :class="{ on: R.follow[r.author] }" @click="toggle('follow', r.author)">{{ R.follow[r.author] ? "팔로잉" : "+ 팔로우" }}</button>
      </div>
      <div class="rdet__board" :class="{ compact:r.ratings.length <= 4 }">
        <div class="rdet__line"><b>{{ r.brand }} {{ r.model }} 평가</b><Stars :score="r.rating" :size="12" /><em>{{ fmtScore(r.rating) }}</em><span>“{{ scoreWord(r.rating) }}”</span></div>
        <button type="button" class="rdet__trim" @click="vehicleOpen = true">차종: {{ r.trim }}<i class="tri tri--r" /></button>
        <dl class="rdet__grid"><div v-for="x in r.ratings" :key="x.label"><dt>{{ x.label }}</dt><dd>{{ x.score.toFixed(1) }}</dd></div></dl>
      </div>
    </section>

    <section class="rdet__body">
      <time class="rdet__date">{{ ymd(r.publishedAt) }} 리뷰 작성</time>
      <div v-if="r.owner && r.purchase" class="own">
        <b class="own__t"><Ico :src="IC.odometer" />{{ r.ownership }}</b>
        <dl class="own__grid" :class="{ wide: (r.purchase.city?.length ?? 0) > 5 || (r.purchase.metric?.length ?? 0) > 9 || r.purchase.price >= 10000 }">
          <div><dd>{{ r.purchase.month }}</dd><dt>구매 시기</dt></div>
          <div><dd>{{ r.purchase.price.toLocaleString() }}만원</dd><dt>차량 가격</dt></div>
          <div><dd>{{ r.purchase.city }}</dd><dt>구매 지역</dt></div>
          <div><dd>{{ r.purchase.metric }}</dd><dt>{{ ["ev", "phev", "erev"].includes(r.powertrain) ? "전기 주행거리" : "실연비" }}</dt></div>
        </dl>
      </div>
      <p class="rdet__text">{{ body.before }}<mark v-if="body.hit" ref="highlighted">{{ body.hit }}</mark>{{ body.after }}</p>
      <div v-if="r.images.length" class="photos">
        <button v-for="(s, i) in r.images" :key="i" type="button" class="photo-open" :aria-label="(i+1)+'번 사진 확대'" @click="openPhoto(i)">
          <img :src="img(s)" alt="" loading="lazy" />
        </button>
        <dialog ref="gallery" aria-label="리뷰 사진" @click.self="gallery?.close()">
          <img v-if="r.images[selected]" :src="img(r.images[selected]!)" :alt="'리뷰 사진 '+(selected+1)" />
          <button type="button" autofocus @click="gallery?.close()">닫기</button>
        </dialog>
      </div>
      <p class="rdet__views">조회 {{ r.views.toLocaleString() }}</p>
    </section>

    <button class="model-link" type="button" @click="browse()">{{ r.brand }} {{ r.model }} 리뷰 더 보기 <span>›</span></button>
    <section v-if="related.length" class="related">
      <h2>관련 리뷰</h2>
      <button v-for="item in related" :key="item.id" @click="go({ view: 'detail', id: item.id })">
        <img v-if="item.images[0]" :src="img(item.images[0])" alt="">
        <span><strong>{{ item.title || item.body }}</strong>
          <b>★ {{ fmtScore(item.rating) }}</b> {{ scoreWord(item.rating) }}
          <small>{{ item.author }}　댓글 {{ reviewCount(item) }}　공감 {{ likeCount(item.id,item.likes) }}</small>
        </span>
      </button>
    </section>
    <Sheet v-if="vehicleOpen" :title="r.brand + ' ' + r.model" full @close="vehicleOpen = false">
      <section class="vehicle-summary">
        <h2>{{ r.trim }}</h2>
        <dl>
          <div><dt>연식</dt><dd>{{ r.year }}년</dd></div>
          <div><dt>동력원</dt><dd>{{ ({ ev:'전기', phev:'플러그인 하이브리드', erev:'주행거리 연장형 전기', hybrid:'하이브리드', ice:'내연기관' })[r.powertrain] }}</dd></div>
        </dl>
        <button type="button" @click="vehicleOpen = false; browse()">이 차종 리뷰 더 보기 ›</button>
      </section>
    </Sheet>
    <Comments threaded @added="added" @removed="removed" ref="cmts" board="review" :post-id="r.id" :list="r.commentList" :total="reviewCount(r)" />
    <DetailBar board="review" :id="r.id" :likes="r.likes" :comments="reviewCount(r)" dislike @comment="cmts?.compose()" />
  </main>
  <main v-else class="gone"><p>지워졌거나 없는 리뷰예요</p><button type="button" @click="replace({ board: 'review', view: 'list' })">목록으로</button></main>
</template>

<style scoped>
.rdet__dark { padding-inline: 16px; padding-bottom: 12px; }
.vehicle-summary { padding:20px 16px; overflow-wrap:anywhere; }
.vehicle-summary h2 { font-size:18px; }
.vehicle-summary dl { display:flex; flex-wrap:wrap; gap:24px; margin-block:24px; }
.vehicle-summary dt { color:#646b77; font-size:13px; }
.vehicle-summary dd { margin:4px 0; font-weight:600; }
.vehicle-summary button { min-height:44px; color:#1552a4; }
.rdet__who { padding-inline:0; padding-bottom:22px; grid-template-columns:32px minmax(0,1fr) auto; gap:8px; }
.rdet__who img { width:32px; height:32px; }
.rdet__who b,.rdet__who span { display:block; overflow-wrap:anywhere; }
.rdet__who b { font-size:15px; line-height:18px; }
.rdet__who span { line-height:17px; }
.rdet__who .follow--dark { min-height:28px; height:28px; padding-inline:10px; background:#fc3; border-radius:2px; }
.rdet__who .follow--dark.on { background:#43454d; color:white; }
.rdet__line b,.rdet__trim { max-width:100%; overflow-wrap:anywhere; white-space:normal; }
.rdet__body { border-radius:16px 16px 0 0; }
.rdet__date { line-height:16px; }
.rdet__head:not(.solid) { background:linear-gradient(125deg,#555862,#42444d); }
.rdet :deep(.dbar) { height:calc(48px + env(safe-area-inset-bottom)); }
.rdet :deep(.dbar__input) { height:44px; border-block:4px solid transparent; background-clip:padding-box; }
.rdet :deep(.dbar__btn) { min-width:44px; height:44px; padding-top:2px; }
.rdet__grid { display:flex; flex-wrap:wrap; gap:6px 12px; }
.rdet__grid dt { white-space:nowrap; }
.rdet__grid div { flex:0 0 auto; min-width:calc(25% - 9px); gap:4px; }
.photos { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 4px; margin-top: 12px; }
.photo-open img { display:block; width:100%; aspect-ratio:1; object-fit:cover; border-radius:4px; }
.photo-open:only-of-type { grid-column:auto; }
.photo-open:only-of-type img { aspect-ratio:auto; }
.photos dialog { padding:0; margin:auto; border:0; background:#111; color:white; }
.photos dialog::backdrop { background:rgb(0 0 0 / 85%); }
.photos dialog img { max-width:90vw; max-height:78dvh; display:block; object-fit:contain; }
.photos dialog button { width:100%; min-height:44px; color:white; }
.rdet__dark { background:linear-gradient(125deg,#555862,#383943 70%,#2d2e35); }
.rdet__mini { min-width:0; max-width:40%; }
.rdet__mini b,.related strong,.related small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.rdet__head { gap:4px; }
.rdet__head.solid .sp { display:none; }
.rdet__head.solid .rdet__mini { flex:1; max-width:none; }
.rdet__mini > span { min-width:0; }
.rdet__mini b { font-size:14px; line-height:18px; }
.rdet__mini small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#697282; font-size:11px; }
.rdet__head .follow { flex:none; color:#242527; min-height:40px; padding:0 9px; font-size:13px; background:linear-gradient(#fc3,#fc3) center/100% 26px no-repeat; }
.rdet__head .follow[aria-pressed="true"] { background:transparent; color:#646b77; }
.rdet__board { min-height:129px; padding:16px 12px; background:repeating-linear-gradient(45deg,#ffffff05 0 2px,transparent 2px 5px),#20212788; }
.rdet__board.compact { min-height:104px; }
.compact .rdet__grid { gap:6px; }
.compact .rdet__grid div { flex:1 0 auto; min-width:0; font-size:12px; }
.rdet__text { font-size:18px; line-height:32px; margin-top:12px; }
.rdet__text mark { scroll-margin-top:56px; color:inherit; background:#ffedba; font-weight:700; }
.rdet__grid { margin-top:14px; column-gap:6px; }
.rdet__grid div { min-width:calc(25% - 4.5px); font-size:12px; gap:6px; }
.rdet__grid dt { letter-spacing:-.02em; }
.rdet__grid dd { font-size:13px; }
.own { padding:12px; min-height:99px; }
.own__grid dd { font-size:14px; }
.own__grid { gap:6px; }
.own__grid.wide { grid-template-columns:repeat(2,minmax(0,1fr)); row-gap:12px; }
.own__grid dd { font-variant-numeric:tabular-nums; }
.own__grid div { min-width:0; overflow-wrap:anywhere; }
.own__grid dt { margin-top:auto; padding-top:3px; }
.photo-open:only-of-type img { max-height:180px; object-fit:contain; }
.model-link,.related button { width:100%; display:flex; align-items:center; gap:12px; text-align:left; }
.model-link { justify-content:space-between; background:#f7f8fc; padding:14px 16px; font-weight:600; color:#3a455c; }
.related { padding:16px; border-bottom:8px solid #f5f6fa; }
.related h2 { margin:0 0 6px; font-size:17px; }
.related button { padding:10px 0; font-size:14px; }
.related img { flex:none; width:96px; height:96px; object-fit:cover; border-radius:5px; }
.related span { min-width:0; }
.related strong { display:-webkit-box; white-space:normal; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow-wrap:anywhere; font-size:16px; line-height:22px; font-weight:500; margin-bottom:6px; }
.related b { color:#9b5900; }
.related small { margin-top:6px; color:#656a76; }
</style>
