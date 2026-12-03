<template>
  <v-app>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </v-app>
</template>

<script setup lang="ts">
const store = useFeaturedStore()
onMounted(() => {
  store.init()
  const t = window.setInterval(() => store.tick(), 60_000)
  onBeforeUnmount(() => window.clearInterval(t))
})
</script>
