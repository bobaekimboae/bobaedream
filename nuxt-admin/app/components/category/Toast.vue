<template>
  <v-snackbar v-model="show" :color="store.toastError ? 'error' : 'secondary'" timeout="3500" location="bottom">{{ store.toast }}</v-snackbar>
</template>

<script setup lang="ts">
const store = useCategoryStore()
const show = computed({ get: () => !!store.toast, set: (v: boolean) => { if (!v) store.toast = '' } })
</script>
