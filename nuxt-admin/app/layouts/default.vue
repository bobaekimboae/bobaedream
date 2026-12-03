<template>
  <v-app-bar flat border="b" height="64" color="surface">
    <div class="d-flex align-center ga-3 px-4 w-100">
      <NuxtLink to="/community/featured" class="d-flex align-center ga-2 text-decoration-none">
        <span class="logo">보</span>
        <strong class="brand">보배드림 관리자</strong>
      </NuxtLink>
      <v-divider vertical class="mx-2 d-none d-sm-flex" />
      <nav class="d-none d-md-flex ga-1">
        <v-btn variant="text" to="/community/featured">인기글 지정</v-btn>
        <v-btn variant="text" to="/preview/main">메인 미리보기</v-btn>
        <v-btn variant="text" :to="`/preview/board/${store.managerBoard}`">게시판 미리보기</v-btn>
      </nav>
      <v-spacer />
      <v-select
        v-model="roleKey"
        :items="roleItems"
        label="역할(시험용)"
        density="compact"
        style="max-width: 220px"
        aria-label="시험용 역할 바꾸기"
      />
    </div>
  </v-app-bar>
  <v-main>
    <slot />
  </v-main>
</template>

<script setup lang="ts">
const store = useFeaturedStore()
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
.logo { width: 30px; height: 30px; border-radius: 50%; background: #306bd9; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; }
.brand { color: #222; font-size: 17px; }
</style>
