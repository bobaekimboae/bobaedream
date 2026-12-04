// 관리자 화면이 부르는 한 곳. 연결이 「서버」면 category-api(Laravel 12)로, 「목업」이면 브라우저 안 MockBackend 로 보낸다.
// 두 쪽은 같은 응답 모양 · 오류 코드를 낸다(category-api/tests/smoke.sh ↔ tests/category-mock.test.ts).
import { MockBackend } from './mock'
import { yearKST } from './engine'
import { ApiError, type AdminField, type AdminNode, type AuditRow, type Field, type Issue, type Node, type PlacementItem, type ReleaseRef, type ReleaseRow, type Schema, type TreeCard } from './types'

export interface Conn { mode: 'mock' | 'server'; base: string; token: string; actor: string }
const CONN_KEY = 'bbm-admin-category-conn'

/** 연결 정보는 이 탭(sessionStorage)에만 둔다. 토큰을 주소 · 파일 · 로그에 남기지 않는다. */
export function loadConn(): Conn {
  try { const raw = sessionStorage.getItem(CONN_KEY); if (raw) return { mode: 'mock', base: '', token: '', actor: '운영팀', ...(JSON.parse(raw) as Partial<Conn>) } } catch { /* 저장 불가 */ }
  return { mode: 'mock', base: '', token: '', actor: '운영팀' }
}
export function saveConn(c: Conn) { try { sessionStorage.setItem(CONN_KEY, JSON.stringify(c)) } catch { /* 저장 불가 */ } }

export interface CategoryApi {
  publicTree(pilot: boolean): Promise<{ release: ReleaseRef; tree: TreeCard[] }>
  publicSchema(code: string, pilot: boolean): Promise<Schema>
  listCategories(): Promise<AdminNode[]>
  createCategory(v: Partial<Node>): Promise<Node>
  updateCategory(id: number, v: Partial<Node>): Promise<Node>
  deleteCategory(id: number): Promise<void>
  reorder(parentId: number | null, ids: number[]): Promise<void>
  getFields(id: number): Promise<PlacementItem[]>
  replaceFields(id: number, items: PlacementItem[]): Promise<PlacementItem[]>
  preview(code: string): Promise<Schema>
  listFields(): Promise<AdminField[]>
  createField(v: Partial<Field>): Promise<Field>
  updateField(id: number, v: Partial<Field>): Promise<Field>
  deleteField(id: number): Promise<void>
  validate(): Promise<{ errors: number; warnings: number; issues: Issue[] }>
  diff(): Promise<{ changed: boolean; draft: Record<string, number> | null; current: Record<string, number> | null; release: ReleaseRef | null }>
  listReleases(): Promise<{ current_id: number | null; releases: ReleaseRow[] }>
  publish(note: string | null): Promise<{ id: number; version: number; published_at: string; warnings: Issue[] }>
  activate(id: number): Promise<{ current_id: number; version: number }>
  audit(limit?: number): Promise<AuditRow[]>
  reset?(): void
}

let mockSingleton: MockBackend | null = null
export function mockApi(actor: () => string, backend?: MockBackend): CategoryApi {
  const m = backend ?? (mockSingleton ??= new MockBackend(yearKST()))
  const a = async <T>(fn: () => T): Promise<T> => fn()
  return {
    publicTree: (p) => a(() => m.publicTree(p)), publicSchema: (c, p) => a(() => m.publicSchema(c, p)),
    listCategories: () => a(() => m.listCategories()), createCategory: (v) => a(() => m.createCategory(v, actor())),
    updateCategory: (id, v) => a(() => m.updateCategory(id, v, actor())), deleteCategory: (id) => a(() => m.deleteCategory(id, actor())),
    reorder: (p, ids) => a(() => m.reorder(p, ids, actor())), getFields: (id) => a(() => m.getFields(id)),
    replaceFields: (id, items) => a(() => m.replaceFields(id, items, actor())), preview: (c) => a(() => m.preview(c)),
    listFields: () => a(() => m.listFields()), createField: (v) => a(() => m.createField(v, actor())),
    updateField: (id, v) => a(() => m.updateField(id, v, actor())), deleteField: (id) => a(() => m.deleteField(id, actor())),
    validate: () => a(() => m.validate()), diff: () => a(() => m.diff()), listReleases: () => a(() => m.listReleases()),
    publish: (n) => a(() => m.publish(n, actor())), activate: (id) => a(() => m.activate(id, actor())), audit: (l) => a(() => m.auditLog(l)),
    reset: () => m.reset(),
  }
}

export function httpApi(conn: Conn): CategoryApi {
  const base = conn.base.replace(/\/+$/, '')
  async function call<T>(method: string, path: string, body?: unknown, admin = true): Promise<T> {
    let res: Response
    try {
      res = await fetch(`${base}/api${path}`, {
        method,
        headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(admin ? { Authorization: `Bearer ${conn.token}`, 'X-Admin-Name': encodeURIComponent(conn.actor.slice(0, 30)) } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
    } catch { throw new ApiError('서버에 연결하지 못했어요. 주소와 CORS 허용 주소를 확인해 주세요.', 0, 'network') }
    if (res.status === 204) return undefined as T
    const j = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(j.error ?? `서버 오류(${res.status})`, res.status, j.code ?? 'http', j.fields ?? [], j.issues ?? [])
    return j.data as T
  }
  return {
    publicTree: (p) => call('GET', `/categories${p ? '?pilot=1' : ''}`, undefined, false),
    publicSchema: (c, p) => call('GET', `/categories/${encodeURIComponent(c)}/schema${p ? '?pilot=1' : ''}`, undefined, false),
    listCategories: () => call('GET', '/admin/categories'), createCategory: (v) => call('POST', '/admin/categories', v),
    updateCategory: (id, v) => call('PATCH', `/admin/categories/${id}`, v), deleteCategory: (id) => call('DELETE', `/admin/categories/${id}`),
    reorder: (p, ids) => call('PUT', '/admin/categories/reorder', { parent_id: p, ids }),
    getFields: (id) => call('GET', `/admin/categories/${id}/fields`), replaceFields: (id, items) => call('PUT', `/admin/categories/${id}/fields`, { items }),
    preview: (c) => call('GET', `/admin/preview/${encodeURIComponent(c)}/schema`),
    listFields: () => call('GET', '/admin/fields'), createField: (v) => call('POST', '/admin/fields', v),
    updateField: (id, v) => call('PATCH', `/admin/fields/${id}`, v), deleteField: (id) => call('DELETE', `/admin/fields/${id}`),
    validate: () => call('GET', '/admin/validate'), diff: () => call('GET', '/admin/diff'), listReleases: () => call('GET', '/admin/releases'),
    publish: (n) => call('POST', '/admin/releases', { note: n }), activate: (id) => call('POST', `/admin/releases/${id}/activate`),
    audit: (l = 50) => call('GET', `/admin/audit?limit=${l}`),
  }
}
