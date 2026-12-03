<script setup lang="ts">
import { BOARDS, useFeatured } from '~/stores/featured'
import { ROLE_LABEL, useModeration, type Role } from '~/stores/moderation'
const store = useFeatured()
const mod = useModeration()
const TITLES: Record<string, string> = { '/': '인기글', '/reports': '신고 처리', '/members': '회원 제재', '/settings': '운영 설정', '/history': '작업 기록', '/board': '게시판', '/preview': '미리보기' }
const route = useRoute()
const tab = computed(() => route.path)
onMounted(() => { store.load(); mod.load(); store.tick(); const t = setInterval(() => store.tick(), 30_000); onBeforeUnmount(() => clearInterval(t)) })
</script>

<template>
  <v-app>
    <v-app-bar flat height="56" color="white" style="border-bottom: 1px solid #E8E8E8">
      <v-app-bar-title style="font-size: 18px; font-weight: 700">{{ TITLES[tab] ?? '커뮤니티 관리' }}</v-app-bar-title>
      <template #append>
        <v-menu>
          <template #activator="{ props }"><v-chip v-bind="props" size="small" variant="outlined" class="mr-3" append-icon="mdi-chevron-down">{{ ROLE_LABEL[mod.role] }}<template v-if="mod.role === 'board'"> · {{ BOARDS[mod.myBoard] }}</template></v-chip></template>
          <v-list density="compact">
            <v-list-subheader>권한 바꿔 보기(시험용)</v-list-subheader>
            <v-list-item title="총괄 관리자" @click="mod.setRole('super')" />
            <v-list-item v-for="(t, k) in BOARDS" :key="k" :title="`게시판 운영자 · ${t}`" @click="mod.setRole('board', String(k))" />
            <v-list-item title="모니터링 담당" @click="mod.setRole('monitor' as Role)" />
          </v-list>
        </v-menu>
      </template>
    </v-app-bar>
    <v-main style="background: #F5F6F8"><div class="mx-auto" style="max-width: 560px"><NuxtPage /></div></v-main>
    <v-bottom-navigation grow height="60" color="secondary" style="border-top: 1px solid #E8E8E8">
      <v-btn to="/" :active="['/', '/board', '/preview'].includes(tab)" exact><v-icon icon="mdi-star-outline" /><span>인기글</span></v-btn>
      <v-btn to="/reports" :active="tab === '/reports'" exact>
        <v-badge :content="mod.openReports.length" :model-value="mod.openReports.length > 0" color="error"><v-icon icon="mdi-flag-outline" /></v-badge><span>신고</span>
      </v-btn>
      <v-btn to="/members" :active="tab === '/members'" exact><v-icon icon="mdi-account-cancel-outline" /><span>회원</span></v-btn>
      <v-btn to="/settings" :active="tab === '/settings'" exact><v-icon icon="mdi-cog-outline" /><span>설정</span></v-btn>
      <v-btn to="/history" :active="tab === '/history'" exact><v-icon icon="mdi-history" /><span>기록</span></v-btn>
    </v-bottom-navigation>
  </v-app>
</template>
