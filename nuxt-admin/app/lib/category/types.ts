// 멀티 차량 카테고리 — 화면 · 목업 · API 가 같이 쓰는 모양. 원본 category-api(Laravel 12), 명세 docs/category-api.md
export const KINDS = ['primary', 'query', 'theme', 'shortcut', 'collection'] as const
export const STATUSES = ['prep', 'pilot', 'open', 'closed'] as const
export const VEHICLE_TYPES = ['CAR', 'TRUCK', 'BIKE', 'CAMPING', 'CONSTRUCTION', 'MATERIAL_HANDLING', 'PARTS', 'ETC'] as const
export const FIELD_TYPES = ['select', 'multiselect', 'range', 'number', 'text', 'boolean'] as const
export const USAGES = ['filter', 'register', 'list', 'detail'] as const
export const BASE_FIELDS = ['vehicle_type', 'category', 'maker', 'model', 'model_year', 'price', 'mileage', 'fuel', 'seller_type', 'listed_at']
export const OPS = ['=', '!=', '<', '<=', '>', '>=', 'in', 'not_in', 'between'] as const

export type Kind = (typeof KINDS)[number]
export type Status = (typeof STATUSES)[number]
export type Usage = (typeof USAGES)[number]

export const KIND_LABEL: Record<Kind, string> = { primary: '소속', query: '조건', theme: '테마', shortcut: '바로가기', collection: '묶음' }
export const KIND_HELP: Record<Kind, string> = {
  primary: '매물이 실제로 저장되는 곳(예: 트럭 › 카고)',
  query: '조건으로 모아 보는 곳(예: 올드카 = 연식 25년 이상)',
  theme: '조건 + 포함 · 제외로 고르는 기획전(예: 슈퍼카)',
  shortcut: '다른 노드로 가는 링크(예: 건설기계 › 지게차)',
  collection: '하위 노드를 묶어 보여 주는 화면(예: 테마관)',
}
export const STATUS_LABEL: Record<Status, string> = { prep: '준비', pilot: '시범', open: '공개', closed: '닫기' }
export const USAGE_LABEL: Record<Usage, string> = { filter: '검색 필터', register: '매물 등록', list: '목록 카드', detail: '상세' }
export const VT_LABEL: Record<string, string> = { CAR: '승용', TRUCK: '트럭·특장', BIKE: '바이크', CAMPING: '캠핑카', CONSTRUCTION: '건설기계', MATERIAL_HANDLING: '자재운반장비', PARTS: '부품·용품', ETC: '기타' }
export const OP_LABEL: Record<string, string> = { '=': '같음', '!=': '다름', '<': '미만', '<=': '이하', '>': '초과', '>=': '이상', in: '중 하나', not_in: '모두 아님', between: '사이' }

export interface Cond { field: string; op: string; value: unknown }
export interface Rule { all?: (Cond | Rule)[]; any?: (Cond | Rule)[]; include?: string[]; exclude?: string[] }

export interface Node {
  id: number; parent_id: number | null; code: string; name: string; kind: Kind; vehicle_type: string | null
  status: Status; allow_listing: boolean; show_main: boolean; inherit_fields: boolean; sort_order: number
  rule: Rule | null; target_id: number | null; description: string | null
}
export interface FieldOption { value: string; label: string; parent?: string | null }
export interface Field { id: number; key: string; label: string; type: string; unit: string | null; parent_key: string | null; options: FieldOption[] }
export interface Placement { category_id: number; field_key: string; usage: Usage; required: boolean; chip: boolean; quick_rail: boolean; hidden: boolean; sort_order: number }
export interface SnapshotData { nodes: Node[]; fields: Field[]; placements: Placement[] }

export interface Issue { level: 'error' | 'warning'; node: string | null; code: string; message: string }
export interface SchemaField { key: string; label: string; type: string; unit: string | null; parent_key: string | null; options: FieldOption[]; required: boolean; chip: boolean; quick_rail: boolean }
export interface TreeCard { code: string; name: string; kind: Kind; vehicle_type: string | null; status: Status; main: boolean; listing: boolean; target?: string | null; children: TreeCard[] }
export interface Schema {
  code: string; name: string; kind: Kind; vehicle_type: string | null; status: Status; listing: boolean
  shortcut: { from: string; to: string } | null
  drillPath: { code: string; name: string }[]
  chips: { key: string; label: string }[]
  quickRail: { type: 'children'; items: { code: string; name: string; kind: Kind }[] } | { type: 'field'; key: string; label: string; options: FieldOption[] } | null
  fields: Record<Usage, SchemaField[]>
  listingFilter: string | null
  release?: ReleaseRef
}
export interface ReleaseRef { id: number; version: number; published_at: string }
export interface AdminNode extends Node { field_count: number; created_at?: string; updated_at?: string }
export interface AdminField extends Field { used_by: number }
export interface PlacementItem { field_key: string; usage: Usage; required: boolean; chip: boolean; quick_rail: boolean; hidden: boolean; sort_order?: number }
export interface ReleaseRow { id: number; version: number; note: string | null; published_by: string; published_at: string; current: boolean }
export interface AuditRow { id: number; actor: string; action: string; target: string; before: unknown; after: unknown; created_at: string }

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string, public fields: string[] = [], public issues: Issue[] = []) { super(message) }
}
