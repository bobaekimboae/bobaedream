// 브라우저 목업 백엔드: category-api 컨트롤러와 같은 응답 · 오류 코드를 낸다(서버 없이 GitHub Pages 에서 시험).
// 초기값은 서버 시더와 같은 파일(category-api/database/data/seed.json). 저장은 이 브라우저(localStorage)에만.
import seed from '../../../../category-api/database/data/seed.json'
import { Engine, visibleStatuses } from './engine'
import { ApiError, BASE_FIELDS, FIELD_TYPES, KINDS, STATUSES, USAGES, VEHICLE_TYPES, type AdminField, type AdminNode, type AuditRow, type Field, type Node, type Placement, type PlacementItem, type ReleaseRef, type ReleaseRow, type Schema, type SnapshotData, type TreeCard, type Issue } from './types'

const KEY = 'bbm-admin-category-v1'
const CODE_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

interface Release { id: number; version: number; snapshot: SnapshotData; note: string | null; published_by: string; published_at: string }
export interface MockState { nodes: Node[]; fields: Field[]; placements: Placement[]; releases: Release[]; pointer: number | null; audit: AuditRow[]; seq: { node: number; field: number; release: number; audit: number } }

type SeedNode = { code: string; name: string; kind: Node['kind']; parent?: string; target?: string; vehicle_type?: string; status?: Node['status']; allow_listing?: boolean; show_main?: boolean; inherit_fields?: boolean; rule?: Node['rule']; description?: string; fields?: { key: string; usage: Placement['usage']; required?: boolean; chip?: boolean; quick_rail?: boolean; hidden?: boolean }[] }
type SeedFile = { fields: { key: string; label: string; type: string; unit?: string; parent_key?: string; options?: Field['options'] }[]; nodes: SeedNode[] }

const iso = () => new Date().toISOString()
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const fail = (message: string, code: string, status = 422, fields: string[] = [], issues: Issue[] = []): never => { throw new ApiError(message, status, code, fields, issues) }

export function seedState(year: number): MockState {
  const s = seed as unknown as SeedFile
  const st: MockState = { nodes: [], fields: [], placements: [], releases: [], pointer: null, audit: [], seq: { node: 0, field: 0, release: 0, audit: 0 } }
  for (const f of s.fields) st.fields.push({ id: ++st.seq.field, key: f.key, label: f.label, type: f.type, unit: f.unit ?? null, parent_key: f.parent_key ?? null, options: f.options ?? [] })
  const order: Record<string, number> = {}
  for (const n of s.nodes) {
    const k = n.parent ?? ''
    order[k] = (order[k] ?? 0) + 1
    st.nodes.push({ id: ++st.seq.node, parent_id: null, code: n.code, name: n.name, kind: n.kind, vehicle_type: n.vehicle_type ?? null, status: n.status ?? 'prep', allow_listing: n.allow_listing ?? false, show_main: n.show_main ?? false, inherit_fields: n.inherit_fields ?? true, sort_order: order[k]!, rule: n.rule ?? null, target_id: null, description: n.description ?? null })
  }
  const id = (code: string) => st.nodes.find((x) => x.code === code)!.id
  for (const n of s.nodes) {
    const node = st.nodes.find((x) => x.code === n.code)!
    node.parent_id = n.parent ? id(n.parent) : null
    node.target_id = n.target ? id(n.target) : null
    const k: Record<string, number> = {}
    for (const p of n.fields ?? []) { k[p.usage] = (k[p.usage] ?? 0) + 1; st.placements.push({ category_id: node.id, field_key: p.key, usage: p.usage, required: p.required ?? false, chip: p.chip ?? false, quick_rail: p.quick_rail ?? false, hidden: p.hidden ?? false, sort_order: k[p.usage]! }) }
  }
  const snap = draftOf(st)
  st.releases.push({ id: ++st.seq.release, version: 1, snapshot: snap, note: '초기값(부의장 설계 v1 · 허브 결정)', published_by: '초기값', published_at: iso() })
  st.pointer = st.releases[0]!.id
  void year
  return st
}

/** Snapshot::fromDraft 와 같은 정렬 */
export function draftOf(st: MockState): SnapshotData {
  const nodes = [...st.nodes].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
  const fields = [...st.fields].sort((a, b) => a.id - b.id)
  const placements = [...st.placements].map((p, i) => ({ p, i })).sort((a, b) => a.p.category_id - b.p.category_id || a.p.sort_order - b.p.sort_order || a.i - b.i).map(({ p }) => p)
  return clone({ nodes, fields, placements })
}

export class MockBackend {
  st: MockState
  constructor(private year: number, private persist = true, initial?: MockState) {
    this.st = initial ?? this.load() ?? seedState(year)
  }

  private load(): MockState | null {
    if (!this.persist) return null
    try { const raw = localStorage.getItem(KEY); return raw ? (JSON.parse(raw) as MockState) : null } catch { return null }
  }
  private save() { if (this.persist) try { localStorage.setItem(KEY, JSON.stringify(this.st)) } catch { /* 저장 공간 없음: 화면에서는 계속 동작 */ } }
  reset() { this.st = seedState(this.year); this.save() }
  private log(actor: string, action: string, target: string, before: unknown = null, after: unknown = null) { this.st.audit.unshift({ id: ++this.st.seq.audit, actor, action, target: target.slice(0, 80), before, after, created_at: iso() }); this.st.audit = this.st.audit.slice(0, 500) }
  private node(id: number) { return this.st.nodes.find((n) => n.id === id) ?? fail('없는 항목이에요.', 'not_found', 404) }
  private current() { const r = this.st.releases.find((x) => x.id === this.st.pointer); return r ?? null }
  private engine(snap: SnapshotData) { return new Engine(snap, this.year) }

  // ── 사용자 화면 ──
  publicTree(pilot: boolean): { release: ReleaseRef; tree: TreeCard[] } {
    const cur = this.current() ?? fail('아직 배포된 카테고리가 없어요.', 'no_release', 503)
    return { release: { id: cur.id, version: cur.version, published_at: cur.published_at }, tree: this.engine(cur.snapshot).tree(visibleStatuses(pilot)) }
  }
  publicSchema(code: string, pilot: boolean): Schema {
    const cur = this.current() ?? fail('아직 배포된 카테고리가 없어요.', 'no_release', 503)
    const s = this.engine(cur.snapshot).schema(code, visibleStatuses(pilot)) ?? fail('없거나 공개 전인 카테고리예요.', 'not_found', 404)
    return { ...s, release: { id: cur.id, version: cur.version, published_at: cur.published_at } }
  }

  // ── 노드 ──
  listCategories(): AdminNode[] {
    return draftOf(this.st).nodes.map((n) => ({ ...n, field_count: this.st.placements.filter((p) => p.category_id === n.id).length }))
  }

  private checkNode(v: Partial<Node>, self: Node | null) {
    const bad: string[] = []
    if (!self || 'code' in v) { if (!v.code || v.code.length > 60 || !CODE_RE.test(v.code) || this.st.nodes.some((n) => n.code === v.code && n.id !== self?.id)) bad.push('code') }
    if (!self || 'name' in v) if (!v.name || v.name.length > 40) bad.push('name')
    if (!self || 'kind' in v) if (!v.kind || !(KINDS as readonly string[]).includes(v.kind)) bad.push('kind')
    if (v.vehicle_type && !(VEHICLE_TYPES as readonly string[]).includes(v.vehicle_type)) bad.push('vehicle_type')
    if (v.status && !(STATUSES as readonly string[]).includes(v.status)) bad.push('status')
    if (v.parent_id != null && !this.st.nodes.some((n) => n.id === v.parent_id)) bad.push('parent_id')
    if (v.target_id != null && !this.st.nodes.some((n) => n.id === v.target_id)) bad.push('target_id')
    if (v.description && v.description.length > 200) bad.push('description')
    if (bad.length) fail('보낸 값이 올바르지 않아요.', 'invalid', 422, bad)
  }

  createCategory(v: Partial<Node>, actor: string): Node {
    this.checkNode(v, null)
    const siblings = this.st.nodes.filter((n) => n.parent_id === (v.parent_id ?? null))
    const n: Node = { id: ++this.st.seq.node, parent_id: v.parent_id ?? null, code: v.code!, name: v.name!, kind: v.kind!, vehicle_type: v.vehicle_type ?? null, status: v.status ?? 'prep', allow_listing: v.allow_listing ?? false, show_main: v.show_main ?? false, inherit_fields: v.inherit_fields ?? true, sort_order: Math.max(0, ...siblings.map((s) => s.sort_order)) + 1, rule: v.rule ?? null, target_id: v.target_id ?? null, description: v.description ?? null }
    this.st.nodes.push(n); this.log(actor, 'category.create', n.code, null, n); this.save()
    return clone(n)
  }

  updateCategory(id: number, v: Partial<Node>, actor: string): Node {
    const n = this.node(id)
    this.checkNode(v, n)
    if (v.parent_id) for (let p = this.st.nodes.find((x) => x.id === v.parent_id); p; p = p.parent_id ? this.st.nodes.find((x) => x.id === p!.parent_id) : undefined) if (p.id === n.id) fail('자기 자신이나 하위 노드 아래로 옮길 수 없어요.', 'cycle', 422, ['parent_id'])
    const before = clone(n)
    const { id: _ignore, sort_order: _s, ...rest } = v as Node
    Object.assign(n, rest)
    this.log(actor, 'category.update', n.code, before, clone(n)); this.save()
    return clone(n)
  }

  deleteCategory(id: number, actor: string) {
    const n = this.node(id)
    if (this.st.nodes.some((x) => x.parent_id === id)) fail('하위 노드가 있으면 지울 수 없어요. 먼저 옮기거나 지워 주세요.', 'has_children', 409)
    if (this.st.nodes.some((x) => x.target_id === id)) fail('이 노드를 가리키는 바로가기가 있어요.', 'has_shortcut', 409)
    if (n.status === 'open') fail('공개 중인 노드는 지울 수 없어요. 먼저 닫기(closed)로 바꿔 주세요.', 'is_open', 409)
    this.st.nodes = this.st.nodes.filter((x) => x.id !== id)
    this.st.placements = this.st.placements.filter((p) => p.category_id !== id)
    this.log(actor, 'category.delete', n.code, n, null); this.save()
  }

  reorder(parentId: number | null, ids: number[], actor: string) {
    const sib = this.st.nodes.filter((n) => n.parent_id === parentId).map((n) => n.id).sort((a, b) => a - b)
    if (JSON.stringify(sib) !== JSON.stringify([...ids].sort((a, b) => a - b))) fail('같은 부모 아래 노드를 빠짐없이 보내 주세요.', 'reorder_mismatch', 422, ['ids'])
    ids.forEach((id, i) => { this.node(id).sort_order = i + 1 })
    this.log(actor, 'category.reorder', `parent:${parentId ?? 'root'}`, null, { ids }); this.save()
  }

  getFields(id: number): PlacementItem[] {
    this.node(id)
    return this.st.placements.filter((p) => p.category_id === id).sort((a, b) => a.usage.localeCompare(b.usage) || a.sort_order - b.sort_order)
      .map((p) => ({ field_key: p.field_key, usage: p.usage, required: p.required, chip: p.chip, quick_rail: p.quick_rail, hidden: p.hidden, sort_order: p.sort_order }))
  }

  replaceFields(id: number, items: PlacementItem[], actor: string): PlacementItem[] {
    const n = this.node(id)
    const bad = items.flatMap((i, k) => [!this.st.fields.some((f) => f.key === i.field_key) ? `items.${k}.field_key` : null, !(USAGES as readonly string[]).includes(i.usage) ? `items.${k}.usage` : null]).filter(Boolean) as string[]
    if (bad.length) fail('보낸 값이 올바르지 않아요.', 'invalid', 422, bad)
    if (n.kind === 'shortcut' && items.length) fail('바로가기에는 필드를 배치하지 않아요.', 'shortcut_fields', 422, ['items'])
    const keys = items.map((i) => `${i.field_key}|${i.usage}`)
    const dupe = keys.find((k, i) => keys.indexOf(k) !== i)
    if (dupe) fail(`같은 쓰임새에 같은 필드를 두 번 넣었어요: ${dupe}`, 'duplicate_field', 422, ['items'])
    const before = this.getFields(id)
    this.st.placements = this.st.placements.filter((p) => p.category_id !== id)
    const order: Record<string, number> = {}
    for (const i of items) { order[i.usage] = (order[i.usage] ?? 0) + 1; this.st.placements.push({ category_id: id, field_key: i.field_key, usage: i.usage, required: !!i.required, chip: !!i.chip, quick_rail: !!i.quick_rail, hidden: !!i.hidden, sort_order: order[i.usage]! }) }
    this.log(actor, 'category.fields', n.code, { items: before }, { items }); this.save()
    return this.getFields(id)
  }

  preview(code: string): Schema {
    return this.engine(draftOf(this.st)).schema(code, STATUSES) ?? fail('없는 카테고리예요.', 'not_found', 404)
  }

  // ── 필드 사전 ──
  listFields(): AdminField[] {
    return draftOf(this.st).fields.map((f) => ({ ...f, used_by: new Set(this.st.placements.filter((p) => p.field_key === f.key).map((p) => p.category_id)).size }))
  }

  private checkField(v: Partial<Field>, self: Field | null) {
    const bad: string[] = []
    if (self && 'key' in v) bad.push('key')
    if (!self && (!v.key || !/^[a-z][a-z0-9_]*$/.test(v.key) || v.key.length > 40 || this.st.fields.some((f) => f.key === v.key) || BASE_FIELDS.includes(v.key))) bad.push('key')
    if (!self || 'label' in v) if (!v.label || v.label.length > 40) bad.push('label')
    if (!self || 'type' in v) if (!v.type || !(FIELD_TYPES as readonly string[]).includes(v.type)) bad.push('type')
    if (v.parent_key && !this.st.fields.some((f) => f.key === v.parent_key)) bad.push('parent_key')
    if (bad.length) fail('보낸 값이 올바르지 않아요.', 'invalid', 422, bad)
    const type = v.type ?? self?.type
    if ((type === 'select' || type === 'multiselect') && !(v.options ?? self?.options)?.length) fail('선택형 필드는 선택지가 1개 이상 있어야 해요.', 'options_required', 422, ['options'])
    if (v.parent_key && self && v.parent_key === self.key) fail('자기 자신을 앞 칸으로 고를 수 없어요.', 'parent_self', 422, ['parent_key'])
    const values = (v.options ?? []).map((o) => o.value)
    const dupe = values.find((x, i) => values.indexOf(x) !== i)
    if (dupe) fail(`선택지 값이 겹쳐요: ${dupe}`, 'options_duplicate', 422, ['options'])
  }

  createField(v: Partial<Field>, actor: string): Field {
    this.checkField(v, null)
    const f: Field = { id: ++this.st.seq.field, key: v.key!, label: v.label!, type: v.type!, unit: v.unit ?? null, parent_key: v.parent_key ?? null, options: v.options ?? [] }
    this.st.fields.push(f); this.log(actor, 'field.create', f.key, null, f); this.save()
    return clone(f)
  }

  updateField(id: number, v: Partial<Field>, actor: string): Field {
    const f = this.st.fields.find((x) => x.id === id) ?? fail('없는 항목이에요.', 'not_found', 404)
    this.checkField(v, f)
    const before = clone(f)
    Object.assign(f, v)
    this.log(actor, 'field.update', f.key, before, clone(f)); this.save()
    return clone(f)
  }

  deleteField(id: number, actor: string) {
    const f = this.st.fields.find((x) => x.id === id) ?? fail('없는 항목이에요.', 'not_found', 404)
    if (this.st.placements.some((p) => p.field_key === f.key)) fail('배치된 곳이 있어 지울 수 없어요. 먼저 배치에서 빼 주세요.', 'field_in_use', 409)
    if (this.st.fields.some((x) => x.parent_key === f.key)) fail('이 칸을 앞 칸으로 쓰는 필드가 있어요.', 'field_is_parent', 409)
    this.st.fields = this.st.fields.filter((x) => x.id !== id)
    this.log(actor, 'field.delete', f.key, f, null); this.save()
  }

  // ── 검사 · 배포 ──
  validate() {
    const issues = this.engine(draftOf(this.st)).validate()
    return { errors: issues.filter((i) => i.level === 'error').length, warnings: issues.filter((i) => i.level === 'warning').length, issues }
  }

  diff() {
    const draft = draftOf(this.st); const cur = this.current()
    const count = (s: SnapshotData | undefined) => (s ? { nodes: s.nodes.length, fields: s.fields.length, placements: s.placements.length } : null)
    return { changed: !cur || JSON.stringify(cur.snapshot) !== JSON.stringify(draft), draft: count(draft), current: count(cur?.snapshot), release: cur ? { id: cur.id, version: cur.version, published_at: cur.published_at } : null }
  }

  listReleases(): { current_id: number | null; releases: ReleaseRow[] } {
    return { current_id: this.st.pointer, releases: [...this.st.releases].sort((a, b) => b.version - a.version).slice(0, 50).map((r) => ({ id: r.id, version: r.version, note: r.note, published_by: r.published_by, published_at: r.published_at, current: r.id === this.st.pointer })) }
  }

  publish(note: string | null, actor: string) {
    const snap = draftOf(this.st)
    const issues = this.engine(snap).validate()
    const errors = issues.filter((i) => i.level === 'error')
    if (errors.length) fail(`고칠 곳이 ${errors.length}개 있어 배포하지 않았어요.`, 'release_invalid', 422, [], errors)
    const cur = this.current()
    if (cur && JSON.stringify(cur.snapshot) === JSON.stringify(snap)) fail('지금 배포본과 바뀐 곳이 없어요.', 'release_unchanged', 409)
    const rel: Release = { id: ++this.st.seq.release, version: Math.max(0, ...this.st.releases.map((r) => r.version)) + 1, snapshot: snap, note: note || null, published_by: actor, published_at: iso() }
    this.st.releases.push(rel); this.st.pointer = rel.id
    this.log(actor, 'release.publish', `v${rel.version}`, null, { note: rel.note, warnings: issues.length }); this.save()
    return { id: rel.id, version: rel.version, published_at: rel.published_at, warnings: issues }
  }

  activate(id: number, actor: string) {
    const r = this.st.releases.find((x) => x.id === id) ?? fail('없는 항목이에요.', 'not_found', 404)
    if (this.st.pointer === id) fail('이미 지금 배포본이에요.', 'release_current', 409)
    const before = this.st.pointer
    this.st.pointer = id
    this.log(actor, 'release.activate', `v${r.version}`, { release_id: before }, { release_id: id }); this.save()
    return { current_id: id, version: r.version }
  }

  auditLog(limit = 50): AuditRow[] { return clone(this.st.audit.slice(0, Math.min(200, Math.max(1, limit)))) }
}
