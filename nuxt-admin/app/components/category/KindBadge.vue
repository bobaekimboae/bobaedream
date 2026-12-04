<template>
  <span class="kb" :class="kind" :title="KIND_HELP[kind]">{{ KIND_LABEL[kind] }}</span>
</template>

<script setup lang="ts">
import { KIND_HELP, KIND_LABEL, type Kind } from '~/lib/category/types'
defineProps<{ kind: Kind }>()
</script>

<style scoped lang="scss">
.kb { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border-radius: 4px; font-size: 11px; font-weight: 700; white-space: nowrap; flex: none; }
.primary { background: #edf3ff; color: #2456b3; }
.query { background: #fff6e5; color: #8a5300; }
.theme { background: #fdf0f7; color: #9c2a6b; }
.shortcut { background: #f1f2f4; color: #595959; }
.collection { background: #eaf6ee; color: #1e6b35; }
</style>
