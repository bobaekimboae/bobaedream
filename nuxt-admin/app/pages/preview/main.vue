<template>
  <v-container class="py-6" style="max-width: 860px">
    <p class="crumb muted">사용자 화면 미리보기 · 커뮤니티 메인 <NuxtLink to="/community/featured?tab=main">관리 화면으로</NuxtLink></p>
    <h1 class="page-title mb-4">인기글</h1>

    <section v-if="data.featured.length" class="mb-6">
      <h2 class="sec">운영자 추천</h2>
      <div class="cards">
        <article v-for="x in data.featured" :key="x.entry.id" class="card">
          <span class="badge rec">운영자 추천</span>
          <h3>{{ x.entry.displayTitle || x.post.title }}</h3>
          <p class="muted small">{{ store.boardName(x.post.board) }} · {{ x.post.author }}</p>
          <p class="small num">추천 {{ x.post.like }} · 댓글 {{ x.post.cmt }}</p>
        </article>
      </div>
    </section>

    <section class="admin-card">
      <h2 class="sec px-5 pt-4">실시간 인기</h2>
      <ol class="list">
        <li v-for="x in data.pinned" :key="'p' + x.entry.id" class="item">
          <span class="rank"><span class="badge pin">인기</span></span>
          <div class="body">
            <div class="title">{{ x.entry.displayTitle || x.post.title }} <span class="cmt">[{{ x.post.cmt }}]</span></div>
            <div class="muted small">{{ store.boardName(x.post.board) }} · {{ x.post.author }}</div>
          </div>
        </li>
        <li v-for="(p, i) in data.ranked" :key="p.id" class="item">
          <span class="rank num">{{ i + 1 }}</span>
          <div class="body">
            <div class="title">{{ p.title }} <span class="cmt">[{{ p.cmt }}]</span></div>
            <div class="muted small">{{ store.boardName(p.board) }} · {{ p.author }} · 점수 {{ score(p) }}</div>
          </div>
        </li>
      </ol>
    </section>
    <p class="muted small mt-3">순위 고정 글은 맨 위 「인기」 자리에, 나머지는 점수로 자동 정렬돼요. 정치·성인 글과 신고 처리 중인 글은 메인 자동 순위에 나오지 않아요.</p>
  </v-container>
</template>

<script setup lang="ts">
import { score } from '~/lib/featured'
const store = useFeaturedStore()
const data = computed(() => { void store.entries; void store.posts; return store.popular('main', null) })
</script>

<style scoped lang="scss">
.crumb { font-size: 13px; margin-bottom: 8px; a { color: #306bd9; margin-left: 8px; } }
.page-title { font-size: 24px; font-weight: 700; margin: 0; }
.sec { font-size: 16px; font-weight: 700; margin: 0 0 12px; }
.small { font-size: 13px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.card { border: 1px solid #e4e7ec; border-radius: 12px; background: #fff; padding: 16px; h3 { font-size: 16px; line-height: 22px; margin: 10px 0 6px; } }
.list { list-style: none; margin: 0; padding: 0; }
.item { display: flex; gap: 12px; align-items: center; padding: 12px 20px; border-top: 1px solid #f0f1f2; }
.rank { width: 40px; text-align: center; font-weight: 700; color: #595959; flex-shrink: 0; }
.body { min-width: 0; }
.title { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmt { color: #306bd9; font-weight: 600; }
</style>
