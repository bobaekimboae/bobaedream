<template>
  <li>
    <div class="row" :class="{ on: selected === row.node.id }" :style="{ paddingLeft: `${8 + row.depth * 18}px` }">
      <button type="button" class="tog" :aria-label="open ? '접기' : '펼치기'" :disabled="!row.children.length" @click="open = !open">
        <v-icon v-if="row.children.length" :icon="open ? mdiChevronDown : mdiChevronRight" size="18" />
      </button>
      <button type="button" class="pick" :aria-current="selected === row.node.id" @click="emit('select', row.node.id)">
        <CategoryKindBadge :kind="row.node.kind" />
        <span class="nm">{{ row.node.name }}</span>
        <span v-if="row.node.kind === 'shortcut'" class="muted small">→ {{ target }}</span>
        <span class="st" :class="row.node.status">{{ STATUS_LABEL[row.node.status] }}</span>
      </button>
    </div>
    <ul v-if="open && row.children.length">
      <CategoryTreeNode v-for="c in row.children" :key="c.node.id" :row="c" :selected="selected" @select="(id: number) => emit('select', id)" />
    </ul>
  </li>
</template>

<script setup lang="ts">
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'
import { STATUS_LABEL } from '~/lib/category/types'
import type { TreeRow } from '~/stores/category'

const props = defineProps<{ row: TreeRow; selected: number | null }>()
const emit = defineEmits<{ select: [id: number] }>()
const store = useCategoryStore()
const open = ref(props.row.depth < 1)
const target = computed(() => store.byId(props.row.node.target_id)?.name ?? '대상 없음')
</script>

<style scoped lang="scss">
ul { list-style: none; padding: 0; margin: 0; }
.row { display: flex; align-items: center; gap: 2px; border-radius: 8px; &:hover { background: #f4f5f7; } &.on { background: #edf3ff; } }
.tog { width: 24px; height: 36px; border: 0; background: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: #595959; &:disabled { cursor: default; } }
.pick { flex: 1; min-width: 0; height: 36px; border: 0; background: none; display: flex; align-items: center; gap: 8px; text-align: left; cursor: pointer; padding-right: 8px; font: inherit; color: #222; }
.nm { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.on .nm { font-weight: 700; color: #2456b3; }
.st { margin-left: auto; font-size: 12px; color: #707070; flex: none; &.open { color: #1e6b35; } &.pilot { color: #8a5300; } &.closed { color: #b3261e; } }
</style>
