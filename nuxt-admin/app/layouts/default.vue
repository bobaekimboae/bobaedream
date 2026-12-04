<template>
  <!-- 관리자 공통 틀: 왼쪽 메뉴(쇼피파이 Polaris · Vuexy 관리자 패턴). 메뉴가 늘어날 것을 대비해 위 탭 대신 세로 메뉴 -->
  <v-navigation-drawer v-model="drawer" :permanent="lgAndUp" :temporary="!lgAndUp" width="248" border="e" color="surface">
    <div class="brand-row">
      <NuxtLink to="/community/featured" class="d-flex align-center ga-2 text-decoration-none">
        <span class="logo">보</span>
        <strong class="brand">보배드림 관리자</strong>
      </NuxtLink>
    </div>
    <nav class="nav" aria-label="관리자 메뉴">
      <p class="group">커뮤니티</p>
      <NuxtLink to="/community/featured" class="item" active-class="on">
        <v-icon :icon="mdiStarCircleOutline" size="20" /> 인기글 지정
        <span v-if="store.requests.length" class="cnt">{{ store.requests.length }}</span>
      </NuxtLink>
      <span class="item off" aria-disabled="true"><v-icon :icon="mdiFlagOutline" size="20" /> 신고 처리 <em>준비 중</em></span>
      <span class="item off" aria-disabled="true"><v-icon :icon="mdiBullhornOutline" size="20" /> 공지 관리 <em>준비 중</em></span>
      <p class="group">멀티 카테고리</p>
      <NuxtLink to="/category" class="item" :class="{ on: route.path === '/category' }"><v-icon :icon="mdiFileTreeOutline" size="20" /> 카테고리 트리</NuxtLink>
      <NuxtLink to="/category/fields" class="item" active-class="on"><v-icon :icon="mdiFormatListChecks" size="20" /> 필드 사전</NuxtLink>
      <NuxtLink to="/category/releases" class="item" active-class="on"><v-icon :icon="mdiRocketLaunchOutline" size="20" /> 배포</NuxtLink>
      <p class="group">사용자 화면 미리보기</p>
      <NuxtLink to="/preview/main" class="item" active-class="on"><v-icon :icon="mdiCellphone" size="20" /> 커뮤니티 메인</NuxtLink>
      <NuxtLink :to="`/preview/board/${store.managerBoard}`" class="item" active-class="on"><v-icon :icon="mdiViewList" size="20" /> 게시판</NuxtLink>
    </nav>
    <template #append>
      <div class="role">
        <v-select v-model="roleKey" :items="roleItems" label="역할(시험용)" density="compact" aria-label="시험용 역할 바꾸기" />
        <p class="role-who">{{ store.actor }}</p>
      </div>
    </template>
  </v-navigation-drawer>

  <v-app-bar v-if="!lgAndUp" flat border="b" height="56" color="surface">
    <v-btn icon variant="text" aria-label="메뉴 열기" @click="drawer = !drawer"><v-icon :icon="mdiMenu" /></v-btn>
    <strong class="brand ml-1">보배드림 관리자</strong>
  </v-app-bar>

  <v-main>
    <slot />
  </v-main>
</template>

<script setup lang="ts">
import { mdiBullhornOutline, mdiCellphone, mdiFileTreeOutline, mdiFlagOutline, mdiFormatListChecks, mdiMenu, mdiRocketLaunchOutline, mdiStarCircleOutline, mdiViewList } from '@mdi/js'
import { useDisplay } from 'vuetify'

const store = useFeaturedStore()
const route = useRoute()
const { lgAndUp } = useDisplay()
const drawer = ref(true)
watch(lgAndUp, (v) => { drawer.value = v }, { immediate: true })

const roleItems = computed(() => [
  { title: '운영팀(전체 권한)', value: 'staff' },
  ...store.boards.filter((b) => !b.mainExcluded || b.code === 'politics').map((b) => ({ title: `${b.name} 매니저`, value: `manager:${b.code}` })),
])
const roleKey = computed({
  get: () => (store.role === 'staff' ? 'staff' : `manager:${store.managerBoard}`),
  set: (v: string) => {
    if (v === 'staff') store.role = 'staff'
    else { store.role = 'manager'; store.managerBoard = v.split(':')[1] ?? 'blackbox' }
  },
})
</script>

<style scoped lang="scss">
.brand-row { height: 64px; display: flex; align-items: center; padding: 0 20px; }
.logo { width: 30px; height: 30px; border-radius: 50%; background: #306bd9; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; }
.brand { color: #222; font-size: 17px; }
.nav { padding: 4px 12px 16px; }
.group { font-size: 12px; font-weight: 600; color: #707070; margin: 16px 8px 6px; }
.item {
  display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 10px; border-radius: 8px;
  color: #222; font-size: 14px; font-weight: 500; text-decoration: none;
  &:hover { background: #f4f5f7; }
  &.on { background: #edf3ff; color: #2456b3; font-weight: 700; }
  &.off { color: #8c8c8c; cursor: default; &:hover { background: none; } }
  em { margin-left: auto; font-style: normal; font-size: 12px; color: #8c8c8c; }
}
.cnt { margin-left: auto; min-width: 20px; height: 20px; border-radius: 10px; background: #222; color: #fff; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; padding: 0 6px; }
.role { padding: 12px 16px 16px; border-top: 1px solid #e4e7ec; }
.role-who { font-size: 12px; color: #707070; margin: 6px 2px 0; }
</style>
