// 브라우저 목업이 category-api 와 같은 규칙 · 오류 코드로 움직이는지(category-api/tests/smoke.sh 의 주요 장면과 같음)
import { describe, expect, it } from 'vitest'
import { MockBackend } from '../app/lib/category/mock'
import { ApiError } from '../app/lib/category/types'

const year = 2026
const fresh = () => new MockBackend(year, false)
const code = (fn: () => unknown) => { try { fn(); return 'ok' } catch (e) { return e instanceof ApiError ? e.code : String(e) } }
const idOf = (m: MockBackend, c: string) => m.st.nodes.find((n) => n.code === c)!.id

describe('카테고리 관리자 목업', () => {
  it('초기값: v1 배포, 준비 · 시범 숨김, 지게차 양쪽', () => {
    const m = fresh()
    const t = m.publicTree(false)
    expect(t.release.version).toBe(1)
    expect(t.tree[0]!.code).toBe('usedcar')
    expect(JSON.stringify(t.tree)).not.toContain('"boat"')
    expect(JSON.stringify(t.tree)).not.toContain('"ev"')
    expect(JSON.stringify(m.publicTree(true).tree)).toContain('"ev"')
    expect(m.publicSchema('construction-forklift', false).shortcut).toEqual({ from: 'construction-forklift', to: 'forklift' })
    expect(m.publicSchema('oldcar', false).listingFilter).toBe('vehicle_type = "CAR" AND model_year <= 2001')
    expect(m.validate().errors).toBe(0)
    expect(m.diff().changed).toBe(false)
  })

  it('조건 없는 테마는 배포를 막고, 고치면 v2 → 되돌리기', () => {
    const m = fresh()
    expect(code(() => m.createCategory({ code: 'Bad Code', name: 'x', kind: 'primary' }, '시험'))).toBe('invalid')
    expect(code(() => m.createCategory({ code: 'usedcar', name: 'x', kind: 'primary' }, '시험'))).toBe('invalid')
    const jdm = m.createCategory({ code: 'jdm', name: 'JDM', kind: 'theme', parent_id: idOf(m, 'theme'), status: 'open' }, '시험')
    expect(m.diff().changed).toBe(true)
    expect(m.validate().issues.map((i) => i.code)).toContain('rule_missing')
    expect(code(() => m.publish('막혀야 함', '시험'))).toBe('release_invalid')
    m.updateCategory(jdm.id, { rule: { all: [{ field: 'vehicle_type', op: '=', value: 'CAR' }, { field: 'maker', op: 'in', value: ['toyota', 'nissan'] }] } }, '시험')
    expect(m.validate().errors).toBe(0)
    expect(code(() => m.updateCategory(idOf(m, 'truck'), { parent_id: idOf(m, 'truck-cargo') }, '시험'))).toBe('cycle')
    const r = m.publish('JDM', '시험')
    expect(r.version).toBe(2)
    expect(code(() => m.publish(null, '시험'))).toBe('release_unchanged')
    expect(m.publicSchema('jdm', false).listingFilter).toBe('vehicle_type = "CAR" AND maker IN ["toyota", "nissan"]')
    const v1 = m.listReleases().releases.find((x) => x.version === 1)!
    m.activate(v1.id, '시험')
    expect(code(() => m.publicSchema('jdm', false))).toBe('not_found')
    expect(m.preview('jdm').code).toBe('jdm')
    expect(code(() => m.activate(v1.id, '시험'))).toBe('release_current')
    expect(m.auditLog()[0]!.action).toBe('release.activate')
  })

  it('바로가기 · 지우기 규칙', () => {
    const m = fresh()
    const sc = m.createCategory({ code: 'camping-shortcut', name: '캠핑카', kind: 'shortcut', status: 'open' }, '시험')
    expect(m.validate().issues.map((i) => i.code)).toContain('shortcut_target')
    expect(code(() => m.replaceFields(sc.id, [{ field_key: 'maker', usage: 'filter', required: false, chip: false, quick_rail: false, hidden: false }], '시험'))).toBe('shortcut_fields')
    expect(code(() => m.deleteCategory(sc.id, '시험'))).toBe('is_open')
    m.updateCategory(sc.id, { status: 'closed' }, '시험')
    expect(code(() => m.deleteCategory(sc.id, '시험'))).toBe('ok')
    expect(code(() => m.deleteCategory(idOf(m, 'camping'), '시험'))).toBe('has_children')
    m.updateCategory(idOf(m, 'forklift'), { status: 'closed' }, '시험')
    expect(code(() => m.deleteCategory(idOf(m, 'forklift'), '시험'))).toBe('has_shortcut')
  })

  it('필드 사전 · 배치', () => {
    const m = fresh()
    expect(code(() => m.createField({ key: 'origin_country', label: '원산지', type: 'select' }, '시험'))).toBe('options_required')
    expect(code(() => m.createField({ key: 'price', label: '가격', type: 'range' }, '시험'))).toBe('invalid')
    const f = m.createField({ key: 'origin_country', label: '원산지', type: 'select', options: [{ value: 'JP', label: '일본' }, { value: 'DE', label: '독일' }] }, '시험')
    expect(code(() => m.updateField(f.id, { key: 'x' } as never, '시험'))).toBe('invalid')
    const imp = idOf(m, 'import')
    const row = { required: false, chip: true, quick_rail: false, hidden: false }
    expect(code(() => m.replaceFields(imp, [{ field_key: 'origin_country', usage: 'filter', ...row }, { field_key: 'origin_country', usage: 'filter', ...row }], '시험'))).toBe('duplicate_field')
    m.replaceFields(imp, [{ field_key: 'origin_country', usage: 'filter', ...row }], '시험')
    expect(m.preview('import').chips.map((c) => c.key)).toContain('origin_country')
    expect(m.publicSchema('import', false).chips.map((c) => c.key)).not.toContain('origin_country')
    expect(code(() => m.deleteField(f.id, '시험'))).toBe('field_in_use')
    m.replaceFields(idOf(m, 'excavator'), [{ field_key: 'truck_subtype', usage: 'filter', required: false, chip: false, quick_rail: false, hidden: false }], '시험')
    expect(m.validate().issues.map((i) => i.code)).toContain('parent_field')
  })

  it('순서 바꾸기', () => {
    const m = fresh()
    const theme = idOf(m, 'theme')
    const kids = m.st.nodes.filter((n) => n.parent_id === theme).map((n) => n.id)
    expect(code(() => m.reorder(theme, [kids[0]!], '시험'))).toBe('reorder_mismatch')
    m.reorder(theme, [...kids].reverse(), '시험')
    expect(m.preview('theme').quickRail).toMatchObject({ type: 'children', items: [{ code: 'supercar' }, { code: 'oldcar' }] })
  })
})
