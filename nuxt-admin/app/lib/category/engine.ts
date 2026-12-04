// 스냅샷 → 사용자 트리 · 카테고리 스키마 · 검사 결과. category-api/app/Support/Engine.php 와 1:1.
// 같은 입력이면 같은 출력이어야 한다(tests/category-engine.test.ts 가 PHP 가 만든 비교 파일로 확인).
import { BASE_FIELDS, KINDS, OPS, STATUSES, USAGES, type Cond, type Field, type Issue, type Node, type Placement, type Rule, type Schema, type SchemaField, type SnapshotData, type Status, type TreeCard, type Usage } from './types'

const isNumeric = (x: unknown) => typeof x === 'number' || (typeof x === 'string' && x.trim() !== '' && !Number.isNaN(Number(x)))

export class Engine {
  private nodes = new Map<number, Node>()
  private byCode = new Map<string, number>()
  private children = new Map<number, number[]>()
  private fields = new Map<string, Field>()
  private placements = new Map<number, Placement[]>()

  constructor(private snap: SnapshotData, private year: number) {
    for (const n of snap.nodes) {
      this.nodes.set(n.id, n); this.byCode.set(n.code, n.id)
      const p = n.parent_id ?? 0
      if (!this.children.has(p)) this.children.set(p, [])
      this.children.get(p)!.push(n.id)
    }
    for (const ids of this.children.values()) ids.sort((a, b) => (this.nodes.get(a)!.sort_order - this.nodes.get(b)!.sort_order) || a - b)
    for (const f of snap.fields) this.fields.set(f.key, f)
    for (const p of snap.placements) {
      if (!this.placements.has(p.category_id)) this.placements.set(p.category_id, [])
      this.placements.get(p.category_id)!.push(p)
    }
    for (const ps of this.placements.values()) ps.sort((a, b) => a.sort_order - b.sort_order)
  }

  // ── 사용자 트리 ──
  tree(statuses: readonly string[]): TreeCard[] { return this.branch(0, statuses) }

  private branch(parent: number, statuses: readonly string[]): TreeCard[] {
    const out: TreeCard[] = []
    for (const id of this.children.get(parent) ?? []) {
      const n = this.nodes.get(id)!
      if (!statuses.includes(n.status)) continue
      if (n.kind === 'shortcut') {
        const t = n.target_id != null ? this.nodes.get(n.target_id) : undefined
        if (!t || !this.visible(t.id, statuses)) continue
      }
      out.push({ ...this.card(n), children: this.branch(id, statuses) })
    }
    return out
  }

  private card(n: Node): Omit<TreeCard, 'children'> {
    const c: Omit<TreeCard, 'children'> = { code: n.code, name: n.name, kind: n.kind, vehicle_type: this.vehicleType(n.id), status: n.status, main: n.show_main, listing: n.allow_listing && n.kind === 'primary' }
    if (n.kind === 'shortcut') c.target = (n.target_id != null ? this.nodes.get(n.target_id)?.code : undefined) ?? null
    return c
  }

  visible(id: number, statuses: readonly string[]): boolean {
    for (let n = this.nodes.get(id); n; n = n.parent_id ? this.nodes.get(n.parent_id) : undefined) {
      if (!statuses.includes(n.status)) return false
    }
    return this.nodes.has(id)
  }

  // ── 카테고리 스키마 ──
  schema(code: string, statuses: readonly string[]): Schema | null {
    let id = this.byCode.get(code)
    if (!id || !this.visible(id, statuses)) return null
    let n = this.nodes.get(id)!
    let shortcut: Schema['shortcut'] = null
    if (n.kind === 'shortcut') {
      const t = n.target_id != null ? this.nodes.get(n.target_id) : undefined
      if (!t || !this.visible(t.id, statuses)) return null
      shortcut = { from: n.code, to: t.code }
      n = t; id = t.id
    }
    const usages = this.effectiveFields(id)
    const filter = usages.filter
    const kids = this.branch(id, statuses)
    const q = filter.find((f) => f.quick_rail)
    const rail: Schema['quickRail'] = kids.length
      ? { type: 'children', items: kids.map((c) => ({ code: c.kind === 'shortcut' ? (c.target as string) : c.code, name: c.name, kind: c.kind })) }
      : q ? { type: 'field', key: q.key, label: q.label, options: q.options } : null
    return {
      code: n.code, name: n.name, kind: n.kind, vehicle_type: this.vehicleType(id), status: n.status, listing: n.allow_listing && n.kind === 'primary',
      shortcut,
      drillPath: this.chain(id).map((a) => ({ code: a.code, name: a.name })),
      chips: filter.filter((f) => f.chip).map((f) => ({ key: f.key, label: f.label })),
      quickRail: rail,
      fields: usages,
      listingFilter: this.listingFilter(id),
    }
  }

  private chain(id: number): Node[] {
    const out: Node[] = []
    for (let n = this.nodes.get(id); n; n = n.parent_id ? this.nodes.get(n.parent_id) : undefined) out.unshift(n)
    return out
  }

  vehicleType(id: number): string | null {
    for (const n of [...this.chain(id)].reverse()) {
      if (n.vehicle_type) return n.vehicle_type
      const vt = this.ruleValue(n.rule, 'vehicle_type')
      if (vt) return vt
    }
    return null
  }

  effectiveFields(id: number): Record<Usage, SchemaField[]> {
    let acc = new Map<string, Placement>()
    for (const n of this.chain(id)) {
      if (!n.inherit_fields) acc = new Map()
      for (const p of this.placements.get(n.id) ?? []) {
        const k = `${p.field_key}|${p.usage}`
        if (p.hidden) { acc.delete(k); continue }
        acc.set(k, p)
      }
    }
    const node = this.nodes.get(id)!
    if (!acc.size && (node.kind === 'query' || node.kind === 'theme')) {
      const vt = this.vehicleType(id)
      if (vt) {
        const base = (this.children.get(0) ?? []).find((i) => this.nodes.get(i)!.kind === 'primary' && this.nodes.get(i)!.vehicle_type === vt)
        if (base) return this.effectiveFields(base)
      }
    }
    const out = Object.fromEntries(USAGES.map((u) => [u, [] as SchemaField[]])) as Record<Usage, SchemaField[]>
    for (const p of acc.values()) {
      const f = this.fields.get(p.field_key)
      if (!f) continue
      out[p.usage].push({ key: f.key, label: f.label, type: f.type, unit: f.unit, parent_key: f.parent_key, options: f.options ?? [], required: p.required, chip: p.chip, quick_rail: p.quick_rail })
    }
    return out
  }

  listingFilter(id: number): string | null {
    const n = this.nodes.get(id)!
    if (n.kind === 'primary') {
      const codes: string[] = []
      const walk = (i: number) => { codes.push(this.nodes.get(i)!.code); for (const c of this.children.get(i) ?? []) if (this.nodes.get(c)!.kind === 'primary') walk(c) }
      walk(id)
      return `category IN [${codes.map((c) => `"${c}"`).join(', ')}]`
    }
    if ((n.kind === 'query' || n.kind === 'theme') && n.rule) return this.ruleToFilter(n.rule)
    return null
  }

  private ruleToFilter(rule: Rule): string {
    const join = rule.any ? ' OR ' : ' AND '
    const q = (x: unknown) => isNumeric(x) ? String(x) : `"${String(x ?? '').replaceAll('"', '\\"')}"`
    const list = (v: unknown) => (Array.isArray(v) ? v : [v])
    const parts = (rule.all ?? rule.any ?? []).map((c) => {
      if ('all' in c || 'any' in c) return `(${this.ruleToFilter(c as Rule)})`
      const cond = c as Cond
      const v = this.resolve(cond.value)
      switch (cond.op) {
        case 'in': return `${cond.field} IN [${list(v).map(q).join(', ')}]`
        case 'not_in': return `NOT ${cond.field} IN [${list(v).map(q).join(', ')}]`
        case 'between': { const a = (v as unknown[]) ?? []; return `${cond.field} ${q(a[0] ?? 0)} TO ${q(a[1] ?? 0)}` }
        default: return `${cond.field} ${cond.op} ${q(v)}`
      }
    })
    parts.push(...(rule.exclude ?? []).map((code) => `NOT category = "${code}"`))
    let base = parts.join(join)
    if (rule.include?.length) base = `(${base}) OR category IN [${rule.include.map((c) => `"${c}"`).join(', ')}]`
    return base
  }

  private resolve(v: unknown): unknown {
    if (typeof v === 'string') { const m = /^now([+-]\d+)?$/.exec(v); if (m) return this.year + Number(m[1] ?? 0) }
    return Array.isArray(v) ? v.map((x) => this.resolve(x)) : v
  }

  private ruleValue(rule: Rule | null, field: string): string | null {
    for (const c of rule?.all ?? []) { const cc = c as Cond; if (cc.field === field && cc.op === '=') return String(cc.value) }
    return null
  }

  // ── 배포 전 검사 ──
  validate(): Issue[] {
    const issues: Issue[] = []
    const err = (level: Issue['level'], node: string | null, code: string, message: string) => issues.push({ level, node, code, message })
    const seen = new Set<string>()
    for (const n of this.snap.nodes) {
      const c = n.code
      if (seen.has(c)) err('error', c, 'duplicate_code', `주소 이름 「${c}」가 겹쳐요.`)
      seen.add(c)
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c)) err('error', c, 'bad_code', '주소 이름은 영문 소문자 · 숫자 · 하이픈만 쓸 수 있어요.')
      if (!(KINDS as readonly string[]).includes(n.kind)) err('error', c, 'bad_kind', '노드 종류가 올바르지 않아요.')
      if (!(STATUSES as readonly string[]).includes(n.status)) err('error', c, 'bad_status', '상태 값이 올바르지 않아요.')
      if (n.parent_id && !this.nodes.has(n.parent_id)) err('error', c, 'parent_missing', '부모 노드가 없어요.')
      let hops = 0
      for (let p = n.parent_id; p && hops < 50; p = this.nodes.get(p)?.parent_id ?? null) { if (p === n.id) { err('error', c, 'cycle', '부모를 따라가면 자기 자신으로 돌아와요.'); break } hops++ }
      const parent = n.parent_id ? this.nodes.get(n.parent_id) : undefined
      if (parent && parent.kind === 'shortcut') err('error', c, 'under_shortcut', '바로가기 아래에는 노드를 둘 수 없어요.')
      if (parent && (n.status === 'open' || n.status === 'pilot') && (parent.status === 'prep' || parent.status === 'closed')) err('warning', c, 'hidden_by_parent', `부모 「${parent.name}」가 공개 전이라 사용자에게 보이지 않아요.`)

      switch (n.kind) {
        case 'shortcut': {
          const t = n.target_id ? this.nodes.get(n.target_id) : undefined
          if (!t) err('error', c, 'shortcut_target', '바로가기가 가리킬 노드를 골라 주세요.')
          else if (t.kind === 'shortcut' || t.id === n.id) err('error', c, 'shortcut_target', '바로가기는 다른 바로가기나 자기 자신을 가리킬 수 없어요.')
          if (this.placements.get(n.id)?.length) err('error', c, 'shortcut_fields', '바로가기에는 필드를 배치하지 않아요(가리키는 노드 것을 씀).')
          break
        }
        case 'query': case 'theme': {
          const conds = n.rule?.all ?? n.rule?.any ?? []
          if (!conds.length) err('error', c, 'rule_missing', '조건 노드에는 조건이 1개 이상 있어야 해요.')
          for (const cond of this.flatConds(conds)) {
            if (!(OPS as readonly string[]).includes(cond.op ?? '')) err('error', c, 'rule_op', `조건 연산자 「${cond.op ?? ''}」를 쓸 수 없어요.`)
            const f = cond.field ?? ''
            if (!BASE_FIELDS.includes(f) && !this.fields.has(f)) err('error', c, 'rule_field', `조건 칸 「${f}」가 필드 사전에 없어요.`)
          }
          for (const code of [...(n.rule?.include ?? []), ...(n.rule?.exclude ?? [])]) if (!this.byCode.has(code)) err('error', c, 'rule_code', `포함/제외 카테고리 「${code}」가 없어요.`)
          if (!this.vehicleType(n.id)) err('warning', c, 'rule_vehicle', '조건에 차량 유형(vehicle_type = …)이 없으면 모든 유형 매물이 섞여요.')
          break
        }
        case 'collection':
          if (n.allow_listing) err('warning', c, 'collection_listing', '묶음 노드는 매물을 직접 받지 않아요. 등록 허용을 꺼 주세요.')
          break
        case 'primary':
          if (!this.vehicleType(n.id)) err('error', c, 'vehicle_type', '최상위 소속 노드에는 차량 유형이 있어야 해요.')
          if (parent && parent.kind === 'primary' && n.vehicle_type && n.vehicle_type !== this.vehicleType(parent.id)) err('warning', c, 'vehicle_type_mismatch', '부모와 차량 유형이 달라요. 매물 원장이 갈라져요.')
          break
      }
      for (const p of this.placements.get(n.id) ?? []) {
        if (!this.fields.has(p.field_key)) err('error', c, 'field_missing', `배치한 필드 「${p.field_key}」가 사전에 없어요.`)
        if (!(USAGES as readonly string[]).includes(p.usage)) err('error', c, 'bad_usage', '필드 쓰임새 값이 올바르지 않아요.')
      }
      if (n.kind === 'primary' || n.kind === 'query' || n.kind === 'theme') {
        const eff = this.effectiveFields(n.id)
        for (const usage of USAGES) {
          const list = eff[usage]
          const keys = list.map((f) => f.key)
          for (const f of list) if (f.parent_key && !keys.includes(f.parent_key)) err('error', c, 'parent_field', `「${f.label}」는 「${this.fields.get(f.parent_key)?.label ?? f.parent_key}」 뒤에 와야 해요(${usage}).`)
        }
        if (n.kind === 'primary' && n.allow_listing && !eff.register.length) err('error', c, 'no_register', '매물 등록을 허용했는데 등록 칸이 하나도 없어요.')
      }
    }
    return issues
  }

  private flatConds(conds: (Cond | Rule)[]): Cond[] {
    const out: Cond[] = []
    for (const c of conds) { if ('all' in c || 'any' in c) out.push(...this.flatConds(((c as Rule).all ?? (c as Rule).any)!)); else out.push(c as Cond) }
    return out
  }
}

export const yearKST = () => Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(new Date()))
export const visibleStatuses = (pilot: boolean): Status[] => (pilot ? ['open', 'pilot'] : ['open'])
