<script setup lang="ts">
// 댓글(동처띠 상세 실측): 「전체 댓글 · N」 → 내 프사 + 입력 알약(이미지 · 이모지) → 목록(프사 36 · 이름 · 본문 · 날짜 · 지역 · 답글 · 공감)
// 댓글이 없으면 「아직 첫 댓글이 없어요」 + 첫 댓글 쓰기 버튼(원본 「快来，前排还空着 · 抢首评」).
import { computed, nextTick, reactive, ref } from "vue";
import Ico from "./Ico.vue";
import { IC } from "../lib/icons";
import { site, avatarUrl } from "../lib/site";
import { daysAgo, type Comment } from "../lib/data";
import { R, toggle } from "../lib/react";
import { doComment, doUncomment } from "../lib/actions";
import type { Board } from "../lib/api/contract";
import { apiMode } from "../lib/api/client";
import { toast } from "../lib/ui";

const p = defineProps<{ threaded?: boolean; board: Board; postId: string; list: Comment[]; total: number }>();
const open = ref(false);
const openReplies = reactive<Record<string, boolean>>({});
// 기존 연비 게시판 시안에만 사용합니다. 리뷰에는 실제 답글만 표시합니다.
const REPLY = ["저도 같은 생각이에요.", "정보 감사합니다!", "제 차도 비슷하게 나와요."];
const REPLY_NAMES = ["도로위산책", "세차장단골", "출퇴근러", "남해안투어"];
const emit = defineEmits<{ added: [comment: Comment]; removed: [id: string] }>();
const remoteReview = p.threaded && apiMode === "server";
const canRemove = (c: Comment) => remoteReview ? c.can?.delete === true : c.author === "나";
const remove = async (id: string) => {
  try {
    await doUncomment(p.board, p.postId, id);
    if (remoteReview) emit("removed", id);
  } catch { toast("댓글을 지우지 못했어요"); }
};
const text = ref("");
const box = ref<HTMLTextAreaElement | null>(null);
const parent = ref<Comment | null>(null);
const sending = ref(false);
const comments = computed(() => remoteReview ? p.list : [...(R.mine[p.postId] ?? []), ...p.list]);
const all = computed(() => comments.value.filter(c => !p.threaded || !c.parentId));
const replies = computed(() => {
  const groups = new Map<string, Comment[]>();
  if (p.threaded) for (const c of comments.value) {
    if (!c.parentId) continue;
    const group = groups.get(c.parentId) ?? [];
    group.push(c);
    groups.set(c.parentId, group);
  }
  return groups;
});
const count = computed(() => p.threaded ? p.total : Math.max(p.total, p.list.length) + (R.mine[p.postId]?.length ?? 0));

const compose = async (target: Comment | null = null) => {
  if (target?.id !== parent.value?.id) text.value = "";
  parent.value = target;
  open.value = true;
  await nextTick();
  box.value?.focus();
};
defineExpose({ compose });
const send = async () => {
  const t = text.value.trim();
  if (!t || sending.value) return;
  sending.value = true;
  try {
    const created = await doComment(p.board, p.postId, t, parent.value?.id);
    if (remoteReview) emit("added", created);
    if (parent.value) openReplies[parent.value.id] = true;
    text.value = "";
    open.value = false;
    toast(parent.value ? "답글을 달았어요" : "댓글을 달았어요");
  } catch (e) { toast((e as Error).message || "댓글을 달지 못했어요"); }
  finally { sending.value = false; }
};
</script>

<template>
  <section class="cmts" :class="{ threaded }" aria-label="댓글">
    <h2 class="cmts__h">전체 댓글 · {{ count }}</h2>
    <button type="button" class="cmts__input" @click="compose()">
      <img :src="avatarUrl('avatar-01.svg')" alt="" />
      <span>좋은 댓글이 위에 먼저 보여요</span>
      <template v-if="!threaded"><Ico :src="IC.image" /><Ico :src="IC.sticker" /></template>
    </button>
    <div v-if="!all.length" class="cmts__empty">
      <b>아직 첫 댓글이 없어요</b>
      <span>의견을 남겨 주세요</span>
      <button type="button" @click="compose()">첫 댓글 쓰기</button>
    </div>
    <ul v-else class="cmts__list">
      <li v-for="c in all" :key="c.id" class="cmt">
        <img :src="avatarUrl(c.avatar)" alt="" class="cmt__av" />
        <div class="cmt__main">
          <b class="cmt__name">{{ c.author }}</b>
          <p class="cmt__body">{{ c.body }}</p>
          <div class="cmt__meta">
            <span>{{ c.daysAgo ? daysAgo(c.daysAgo) : "방금" }}<template v-if="c.region"> · {{ c.region }}</template></span>
            <button v-if="canRemove(c)" type="button" @click="remove(c.id)">삭제</button>
            <button v-else type="button" @click="compose(threaded ? c : null)">답글</button>
        <div class="cmt__votes">
        <button type="button" class="cmt__like" :class="{ on: R.cLike[c.id] }" :aria-pressed="Boolean(R.cLike[c.id])" :aria-label="`공감 ${c.likes + (R.cLike[c.id] ? 1 : 0)}`" @click="toggle('cLike', c.id)">
          <Ico :src="IC.like" /><span>{{ c.likes + (R.cLike[c.id] ? 1 : 0) || "공감" }}</span>
        </button>
        <button type="button" class="cmt__like" :class="{ on: R.cLike['x' + c.id] }" :aria-pressed="Boolean(R.cLike['x' + c.id])" aria-label="비공감" @click="toggle('cLike', 'x' + c.id)"><Ico :src="IC.dislike" /></button>
        </div>
          </div>
          <ul v-if="openReplies[c.id]" class="cmt__replies">
            <li v-for="reply in replies.get(c.id)" :key="reply.id" :data-parent-id="c.id">
              <b>{{ reply.author }}</b>{{ reply.body }}
              <button v-if="canRemove(reply)" type="button" @click="remove(reply.id)">삭제</button>
            </li>
            <template v-if="!threaded">
              <li v-for="(t,j) in REPLY.slice(0,c.replies)" :key="j"><b>{{ REPLY_NAMES[(j+c.likes)%REPLY_NAMES.length] }}</b>{{ t }}</li>
            </template>
          </ul>
          <button v-if="threaded ? replies.has(c.id) : c.replies" type="button" class="cmt__more" :aria-expanded="Boolean(openReplies[c.id])" @click="openReplies[c.id] = !openReplies[c.id]">{{ openReplies[c.id] ? "답글 접기" : `답글 ${threaded ? replies.get(c.id)?.length : c.replies}개 더 보기` }}<i :class="{ up: openReplies[c.id] }" /></button>
        </div>
      </li>
      <li class="cmts__end">더 이상 댓글이 없어요</li>
    </ul>

    <div v-if="open" class="compose" role="dialog" aria-modal="true" aria-label="댓글 쓰기">
      <div class="compose__dim" @click="open = false" />
      <div class="compose__box">
        <b v-if="parent">{{ parent.author }}님에게 답글</b>
        <textarea ref="box" v-model="text" maxlength="500" rows="3" placeholder="좋은 댓글이 위에 먼저 보여요" aria-label="댓글" @keydown.esc="open = false" />
        <div class="compose__foot"><span>{{ [...text].length }}/500</span><button type="button" :disabled="sending || !text.trim()" @click="send">등록</button></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.threaded .cmts__input { grid-template-columns: 32px 1fr; padding-right: 0; }
.threaded .cmts__input span { border-radius: 18px; }
.cmt__replies { overflow-wrap: anywhere; }
</style>
