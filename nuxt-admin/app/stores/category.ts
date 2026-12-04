// 멀티 차량 카테고리 관리자 저장소. 실제 동작은 lib/category/client.ts(서버 또는 브라우저 목업)가 한다.
import { defineStore } from 'pinia'
import { httpApi, loadConn, mockApi, saveConn, type CategoryApi, type Conn } from '~/lib/category/client'
import { ApiError, type AdminField, type AdminNode } from '~/lib/category/types'

export interface TreeRow { node: AdminNode; depth: number; children: TreeRow[] }

export const useCategoryStore = defineStore('category', {
  state: () => ({
    conn: { mode: 'mock', base: '', token: '', actor: '운영팀' } as Conn,
    nodes: [] as AdminNode[],
    fields: [] as AdminField[],
    diff: null as null | { changed: boolean; release: { version: number; published_at: string } | null },
    loading: false,
    ready: false,
    toast: '' as string,
    toastError: false,
  }),
  getters: {
    api(state): CategoryApi { return state.conn.mode === 'server' ? httpApi(state.conn) : mockApi(() => state.conn.actor || '운영팀') },
    byId: (s) => (id: number | null | undefined) => s.nodes.find((n) => n.id === id),
    byCode: (s) => (code: string) => s.nodes.find((n) => n.code === code),
    tree(state): TreeRow[] {
      const build = (parent: number | null, depth: number): TreeRow[] => state.nodes
        .filter((n) => n.parent_id === parent).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((node) => ({ node, depth, children: build(node.id, depth + 1) }))
      return build(null, 0)
    },
  },
  actions: {
    init() {
      if (this.ready) return
      this.conn = loadConn()
      this.ready = true
      return this.refresh()
    },
    setConn(c: Conn) { this.conn = { ...c }; saveConn(this.conn); return this.refresh() },
    say(msg: string, error = false) { this.toast = msg; this.toastError = error },
    fail(e: unknown) {
      const msg = e instanceof ApiError ? e.message : '알 수 없는 오류가 났어요.'
      this.say(msg, true)
      return e instanceof ApiError ? e : null
    },
    async refresh() {
      this.loading = true
      try {
        const [nodes, fields, diff] = await Promise.all([this.api.listCategories(), this.api.listFields(), this.api.diff()])
        this.nodes = nodes; this.fields = fields; this.diff = diff
      } catch (e) { this.fail(e) } finally { this.loading = false }
    },
    async refreshDiff() { try { this.diff = await this.api.diff() } catch (e) { this.fail(e) } },
    /** 작업 하나를 돌리고 목록 · 바뀐 곳을 새로 읽는다. 성공하면 결과, 실패하면 ApiError(화면이 틀린 칸을 표시) */
    async run<T>(fn: (api: CategoryApi) => Promise<T>, okMsg?: string): Promise<{ ok: true; data: T } | { ok: false; error: ApiError | null }> {
      try {
        const data = await fn(this.api)
        await this.refresh()
        if (okMsg) this.say(okMsg)
        return { ok: true, data }
      } catch (e) { return { ok: false, error: this.fail(e) } }
    },
    resetMock() { this.api.reset?.(); this.say('예시 데이터로 되돌렸어요.'); return this.refresh() },
  },
})
