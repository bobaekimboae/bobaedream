<template>
  <v-container class="py-6 cat-page" style="max-width: 1100px">
    <CategoryConnBar title="배포" desc="편집본을 검사한 뒤 한 번에 내보내요. 문제가 생기면 이전 배포본으로 바로 되돌릴 수 있어요(편집본은 그대로)." />

    <section class="admin-card pa-5 mb-4">
      <div class="d-flex align-center ga-2 mb-3 flex-wrap">
        <h2 class="sec-title">배포 전 검사</h2>
        <v-chip size="small" :color="check?.errors ? 'error' : 'success'" variant="tonal">고칠 곳 {{ check?.errors ?? '-' }}</v-chip>
        <v-chip size="small" :color="check?.warnings ? 'warning' : undefined" variant="tonal">확인할 곳 {{ check?.warnings ?? '-' }}</v-chip>
        <v-spacer />
        <v-btn size="small" variant="text" :prepend-icon="mdiRefresh" @click="loadCheck">다시 검사</v-btn>
      </div>
      <ul v-if="check?.issues.length" class="issues">
        <li v-for="(i, k) in check.issues" :key="k" :class="i.level">
          <span class="lv">{{ i.level === 'error' ? '고칠 곳' : '확인' }}</span>
          <NuxtLink v-if="i.node && store.byCode(i.node)" :to="{ path: '/category', query: { node: i.node } }">{{ store.byCode(i.node)!.name }}</NuxtLink>
          <code v-else-if="i.node">{{ i.node }}</code>
          <span>{{ i.message }}</span>
        </li>
      </ul>
      <p v-else-if="check" class="muted">문제없어요.</p>

      <v-divider class="my-4" />
      <div class="d-flex ga-3 align-start flex-wrap">
        <v-text-field v-model="note" label="배포 메모(무엇을 바꿨는지)" maxlength="200" style="min-width: 260px; flex: 1" />
        <v-btn color="primary" size="large" :disabled="!store.diff?.changed || !!check?.errors" :loading="busy" @click="publish">배포하기</v-btn>
      </div>
      <p class="muted small mt-1">{{ !store.diff?.changed ? '지금 배포본과 바뀐 곳이 없어요.' : check?.errors ? '고칠 곳을 먼저 고쳐 주세요.' : '배포하면 사용자 화면(GET /api/categories)이 바로 바뀌어요.' }}</p>
    </section>

    <section class="admin-card pa-5 mb-4">
      <h2 class="sec-title mb-3">배포 기록</h2>
      <table class="tbl">
        <thead><tr><th>버전</th><th>메모</th><th>배포한 사람</th><th>시각</th><th /></tr></thead>
        <tbody>
          <tr v-for="r in releases" :key="r.id">
            <td><strong>v{{ r.version }}</strong> <v-chip v-if="r.current" size="x-small" color="primary" variant="flat" class="ml-1">지금 나가는 중</v-chip></td>
            <td>{{ r.note ?? '-' }}</td>
            <td>{{ r.published_by }}</td>
            <td class="num">{{ when(r.published_at) }}</td>
            <td class="r"><v-btn v-if="!r.current" size="small" variant="outlined" @click="activate(r.id, r.version)">이 버전으로 되돌리기</v-btn></td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="admin-card pa-5">
      <h2 class="sec-title mb-3">작업 기록</h2>
      <ul class="audit">
        <li v-for="a in audit" :key="a.id"><span class="num muted small">{{ when(a.created_at) }}</span> <strong>{{ a.actor }}</strong> {{ ACTION[a.action] ?? a.action }} <code>{{ a.target }}</code></li>
        <li v-if="!audit.length" class="muted small">아직 기록이 없어요.</li>
      </ul>
    </section>
    <CategoryToast />
  </v-container>
</template>

<script setup lang="ts">
import { mdiRefresh } from '@mdi/js'
import type { AuditRow, Issue, ReleaseRow } from '~/lib/category/types'

const store = useCategoryStore()
await store.init()
const check = ref<{ errors: number; warnings: number; issues: Issue[] } | null>(null)
const releases = ref<ReleaseRow[]>([])
const audit = ref<AuditRow[]>([])
const note = ref('')
const busy = ref(false)
const ACTION: Record<string, string> = { 'category.create': '노드 만듦', 'category.update': '노드 고침', 'category.delete': '노드 지움', 'category.reorder': '순서 바꿈', 'category.fields': '필드 배치 바꿈', 'field.create': '필드 만듦', 'field.update': '필드 고침', 'field.delete': '필드 지움', 'release.publish': '배포', 'release.activate': '배포본 바꿈(되돌리기)' }
const when = (s: string) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(s))

async function loadCheck() { try { check.value = await store.api.validate() } catch (e) { store.fail(e) } }
async function loadLists() {
  try { const [r, a] = await Promise.all([store.api.listReleases(), store.api.audit(30)]); releases.value = r.releases; audit.value = a } catch (e) { store.fail(e) }
}
async function publish() {
  busy.value = true
  const r = await store.run((api) => api.publish(note.value.trim() || null))
  busy.value = false
  if (r.ok) { store.say(`v${r.data.version} 을 배포했어요.`); note.value = '' } else if (r.error?.issues.length) check.value = { errors: r.error.issues.length, warnings: 0, issues: r.error.issues }
  await Promise.all([loadCheck(), loadLists()])
}
async function activate(id: number, version: number) {
  const r = await store.run((api) => api.activate(id), `v${version} 으로 되돌렸어요. 편집본은 그대로예요.`)
  if (r.ok) await loadLists()
}
watch(() => store.conn, () => Promise.all([loadCheck(), loadLists()]), { deep: true })
await Promise.all([loadCheck(), loadLists()])
</script>

<style scoped lang="scss">
.issues { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
.issues li { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.lv { font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
.error .lv { background: #fdecea; color: #b3261e; }
.warning .lv { background: #fff6e5; color: #8a5300; }
.tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.tbl th { text-align: left; font-size: 12px; font-weight: 600; color: #707070; padding: 8px; border-bottom: 1px solid #e4e7ec; }
.tbl td { padding: 4px 8px; height: 48px; border-bottom: 1px solid #f1f2f4; }
.r { text-align: right; }
code { font-size: 12px; background: #f4f5f7; padding: 2px 6px; border-radius: 4px; }
.audit { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
</style>
