<script setup lang="ts">
import { BOARDS } from '~/stores/featured'
import { ROLE_LABEL, useModeration, type Role } from '~/stores/moderation'
const mod = useModeration()
const roleSheet = ref(false)
function pick(r: Role, b?: string) { mod.setRole(r, b); roleSheet.value = false }
</script>

<template>
  <div class="pa-4">
    <v-card rounded="lg" flat border>
      <v-list class="py-0">
        <v-list-item to="/members" prepend-icon="mdi-account-cancel-outline" title="회원 제재" :subtitle="`제재 중 ${[...new Set(mod.sanctions.map((x) => x.member))].filter((m) => mod.activeSanction(m)).length}명 · 이의제기 ${mod.appeals.filter((a) => a.status === 'open').length}건`" append-icon="mdi-chevron-right" />
        <v-divider />
        <v-list-item to="/settings" prepend-icon="mdi-cog-outline" title="운영 설정" subtitle="금칙어 · 자동 기준 · 권한" append-icon="mdi-chevron-right" />
        <v-divider />
        <v-list-item to="/history" prepend-icon="mdi-history" title="작업 기록" subtitle="누가 무엇을 했는지 · 되돌리기" append-icon="mdi-chevron-right" />
        <v-divider />
        <v-list-item to="/preview" prepend-icon="mdi-cellphone" title="사용자 화면 미리보기" append-icon="mdi-chevron-right" />
      </v-list>
    </v-card>
    <v-card rounded="lg" flat border class="mt-3">
      <v-list-item prepend-icon="mdi-shield-account-outline" title="내 권한(시험용)" :subtitle="ROLE_LABEL[mod.role] + (mod.role === 'board' ? ` · ${BOARDS[mod.myBoard]}` : '')" append-icon="mdi-chevron-right" @click="roleSheet = true" />
    </v-card>

    <v-bottom-sheet v-model="roleSheet">
      <v-card rounded="t-xl">
        <div class="d-flex align-center px-4" style="height: 56px; border-bottom: 1px solid #E8E8E8">
          <div style="font-size: 18px; font-weight: 700">권한 바꿔 보기</div><v-spacer /><v-btn icon="mdi-close" variant="text" aria-label="닫기" @click="roleSheet = false" />
        </div>
        <v-list class="role-list">
          <v-list-item title="총괄 관리자" @click="pick('super')" />
          <v-list-item v-for="(t, k) in BOARDS" :key="k" :title="`게시판 운영자 · ${t}`" @click="pick('board', String(k))" />
          <v-list-item title="모니터링 담당" @click="pick('monitor')" />
        </v-list>
      </v-card>
    </v-bottom-sheet>
  </div>
</template>
