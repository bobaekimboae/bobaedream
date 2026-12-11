<script setup lang="ts">
import { useFeatured } from '~/stores/featured'
import { useModeration } from '~/stores/moderation'
// 레딧 모드 도구처럼: 처리함(신고 대기열)이 첫 화면, 아래 메뉴는 3칸만
const store = useFeatured()
const mod = useModeration()
const TITLES: Record<string, string> = { '/': '처리함', '/reports': '처리함', '/featured': '인기글', '/more': '더보기', '/members': '회원 제재', '/settings': '운영 설정', '/history': '작업 기록', '/board': '게시판에서 고르기', '/preview': '미리보기' }
const SUB = ['/members', '/settings', '/history', '/board', '/preview']
const route = useRoute()
const router = useRouter()
const tab = computed(() => route.path)
onMounted(() => { store.load(); mod.load(); store.tick(); const t = setInterval(() => store.tick(), 30_000); onBeforeUnmount(() => clearInterval(t)) })
</script>

<template>
  <v-app>
    <v-app-bar flat height="56" color="white" style="border-bottom: 1px solid #E8E8E8">
      <template v-if="SUB.includes(tab)" #prepend><v-btn icon="mdi-chevron-left" variant="text" aria-label="뒤로" @click="router.back()" /></template>
      <v-app-bar-title style="font-size: 18px; font-weight: 700">{{ TITLES[tab] ?? '커뮤니티 관리' }}</v-app-bar-title>
    </v-app-bar>
    <v-main style="background: #F5F6F8"><div class="mx-auto" style="max-width: 560px"><NuxtPage /></div></v-main>
    <v-bottom-navigation grow height="60" color="secondary" style="border-top: 1px solid #E8E8E8">
      <v-btn to="/" :active="['/', '/reports'].includes(tab)" exact>
        <v-badge :content="mod.openReports.length" :model-value="mod.openReports.length > 0" color="error"><v-icon icon="mdi-tray-full" /></v-badge><span>처리함</span>
      </v-btn>
      <v-btn to="/featured" :active="['/featured', '/board', '/preview'].includes(tab)" exact><v-icon icon="mdi-star-outline" /><span>인기글</span></v-btn>
      <v-btn to="/more" :active="['/more', '/members', '/settings', '/history'].includes(tab)" exact><v-icon icon="mdi-dots-horizontal" /><span>더보기</span></v-btn>
    </v-bottom-navigation>
  </v-app>
</template>
