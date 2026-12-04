<template>
  <!-- 사용자 화면이 받는 값(GET /categories/{code}/schema)을 화면 모양으로 보여 준다 -->
  <div v-if="schema" class="sp">
    <p class="muted small mb-1">
      <template v-for="(d, i) in schema.drillPath" :key="d.code"><span v-if="i"> › </span>{{ d.name }}</template>
      <span v-if="schema.shortcut"> · 바로가기 「{{ schema.shortcut.from }}」 → 「{{ schema.shortcut.to }}」</span>
    </p>
    <div class="phone">
      <strong class="t">{{ schema.name }}</strong>
      <div class="pill-row mt-2" aria-label="상단 칩">
        <span class="pill fake dark">필터</span>
        <span v-for="c in schema.chips" :key="c.key" class="pill fake">{{ c.label }} ▾</span>
      </div>
      <div v-if="schema.quickRail" class="rail mt-3" :aria-label="schema.quickRail.type === 'children' ? '하위 카테고리 줄' : `${schema.quickRail.label} 줄`">
        <template v-if="schema.quickRail.type === 'children'">
          <span v-for="it in schema.quickRail.items" :key="it.code" class="cell"><span class="ph" />{{ it.name }}<em v-if="it.kind === 'shortcut'">바로가기</em></span>
        </template>
        <template v-else>
          <span v-for="o in schema.quickRail.options.slice(0, 12)" :key="o.value" class="cell"><span class="ph" />{{ o.label }}</span>
        </template>
      </div>
      <p v-else class="muted small mt-3">퀵필터 줄 없음</p>
    </div>
    <dl class="meta mt-3">
      <dt>차량 유형</dt><dd>{{ schema.vehicle_type ?? '-' }}</dd>
      <dt>매물 등록</dt><dd>{{ schema.listing ? '받음' : '받지 않음' }}</dd>
      <dt>검색 조건</dt><dd><code>{{ schema.listingFilter ?? '(묶음 화면 · 매물 목록 없음)' }}</code></dd>
    </dl>
    <div class="usages mt-3">
      <div v-for="u in USAGES" :key="u" class="us">
        <p class="muted small mb-1">{{ USAGE_LABEL[u] }} {{ schema.fields[u].length }}</p>
        <span v-for="x in schema.fields[u]" :key="x.key" class="fk" :class="{ req: x.required }">{{ x.label }}<template v-if="x.unit"> ({{ x.unit }})</template></span>
        <span v-if="!schema.fields[u].length" class="muted small">-</span>
      </div>
    </div>
  </div>
  <p v-else class="muted">{{ error || '불러오는 중…' }}</p>
</template>

<script setup lang="ts">
import { USAGES, USAGE_LABEL, type Schema } from '~/lib/category/types'
defineProps<{ schema: Schema | null; error?: string }>()
</script>

<style scoped lang="scss">
.phone { border: 1px solid #e4e7ec; border-radius: 16px; padding: 16px; background: #fff; max-width: 420px; }
.t { font-size: 18px; }
.fake { cursor: default; background: #f4f4f4; border-color: #f4f4f4; &.dark { background: #222; color: #fff; border-color: #222; } }
.rail { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: thin; }
.cell { flex: none; width: 76px; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 12px; text-align: center; color: #595959; em { font-style: normal; font-size: 10px; color: #8c8c8c; } }
.ph { width: 40px; height: 40px; border-radius: 50%; background: #f1f2f4; }
.meta { display: grid; grid-template-columns: 88px 1fr; gap: 4px 12px; font-size: 13px; margin: 0; dt { color: #707070; } dd { margin: 0; min-width: 0; overflow-wrap: anywhere; } code { font-size: 12px; background: #f4f5f7; padding: 2px 6px; border-radius: 4px; } }
.usages { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 700px) { .usages { grid-template-columns: 1fr; } }
.fk { display: inline-block; margin: 0 4px 4px 0; padding: 0 8px; height: 24px; line-height: 24px; border-radius: 12px; border: 1px solid #e4e7ec; font-size: 12px; &.req { border-color: #306bd9; color: #2456b3; } }
</style>
