<?php

namespace BbCategory\Support;

/**
 * 스냅샷 배열 → 사용자 트리 · 카테고리 스키마 · 검사 결과. DB 를 보지 않는 순수 함수만 둔다.
 * nuxt-admin/app/lib/category/engine.ts 와 1:1(같은 입력이면 같은 출력: tests/smoke.sh 가 비교 파일을 만든다).
 */
final class Engine
{
    private array $nodes = [];      // id → node
    private array $byCode = [];     // code → id
    private array $children = [];   // parent id(0=최상위) → [id...]
    private array $fields = [];     // key → field
    private array $placements = []; // category id → [placement...]

    public function __construct(private array $snap, private int $year)
    {
        foreach ($snap['nodes'] as $n) { $this->nodes[$n['id']] = $n; $this->byCode[$n['code']] = $n['id']; $this->children[$n['parent_id'] ?? 0][] = $n['id']; }
        foreach ($this->children as &$ids) usort($ids, fn ($a, $b) => [$this->nodes[$a]['sort_order'], $a] <=> [$this->nodes[$b]['sort_order'], $b]);
        unset($ids);
        foreach ($snap['fields'] as $f) $this->fields[$f['key']] = $f;
        foreach ($snap['placements'] as $p) $this->placements[$p['category_id']][] = $p;
        foreach ($this->placements as &$ps) usort($ps, fn ($a, $b) => $a['sort_order'] <=> $b['sort_order']);
        unset($ps);
    }

    // ── 사용자 트리 ─────────────────────────────────────────

    /** @param string[] $statuses 보여 줄 상태(기본 open, 시범 포함하면 pilot 추가) */
    public function tree(array $statuses): array
    {
        return $this->branch(0, $statuses);
    }

    private function branch(int $parent, array $statuses): array
    {
        $out = [];
        foreach ($this->children[$parent] ?? [] as $id) {
            $n = $this->nodes[$id];
            if (! in_array($n['status'], $statuses, true)) continue;
            if ($n['kind'] === 'shortcut') { $t = $this->nodes[$n['target_id']] ?? null; if (! $t || ! $this->visible($t['id'], $statuses)) continue; }
            $out[] = $this->card($n) + ['children' => $this->branch($id, $statuses)];
        }
        return $out;
    }

    private function card(array $n): array
    {
        $c = ['code' => $n['code'], 'name' => $n['name'], 'kind' => $n['kind'], 'vehicle_type' => $this->vehicleType($n['id']), 'status' => $n['status'], 'main' => $n['show_main'], 'listing' => $n['allow_listing'] && $n['kind'] === 'primary'];
        if ($n['kind'] === 'shortcut') $c['target'] = $this->nodes[$n['target_id']]['code'] ?? null;
        return $c;
    }

    public function visible(int $id, array $statuses): bool
    {
        for ($n = $this->nodes[$id] ?? null; $n; $n = $n['parent_id'] ? ($this->nodes[$n['parent_id']] ?? null) : null) {
            if (! in_array($n['status'], $statuses, true)) return false;
        }
        return isset($this->nodes[$id]);
    }

    // ── 카테고리 스키마(목록 · 등록 화면이 읽는 값) ─────────────

    public function schema(string $code, array $statuses): ?array
    {
        $id = $this->byCode[$code] ?? null;
        if (! $id || ! $this->visible($id, $statuses)) return null;
        $n = $this->nodes[$id];
        $shortcut = null;
        if ($n['kind'] === 'shortcut') {
            $t = $this->nodes[$n['target_id']] ?? null;
            if (! $t || ! $this->visible($t['id'], $statuses)) return null;
            $shortcut = ['from' => $n['code'], 'to' => $t['code']];
            $n = $t; $id = $t['id'];
        }
        $usages = $this->effectiveFields($id);
        $filter = $usages['filter'];
        $kids = array_values(array_filter($this->branch($id, $statuses), fn ($c) => true));
        $rail = $kids
            ? ['type' => 'children', 'items' => array_map(fn ($c) => ['code' => $c['kind'] === 'shortcut' ? $c['target'] : $c['code'], 'name' => $c['name'], 'kind' => $c['kind']], $kids)]
            : (($q = current(array_filter($filter, fn ($f) => $f['quick_rail']))) ? ['type' => 'field', 'key' => $q['key'], 'label' => $q['label'], 'options' => $q['options']] : null);
        return [
            'code' => $n['code'], 'name' => $n['name'], 'kind' => $n['kind'], 'vehicle_type' => $this->vehicleType($id),
            'status' => $n['status'], 'listing' => $n['allow_listing'] && $n['kind'] === 'primary',
            'shortcut' => $shortcut,
            'drillPath' => array_map(fn ($a) => ['code' => $a['code'], 'name' => $a['name']], $this->chain($id)),
            'chips' => array_values(array_map(fn ($f) => ['key' => $f['key'], 'label' => $f['label']], array_filter($filter, fn ($f) => $f['chip']))),
            'quickRail' => $rail,
            'fields' => $usages,
            'listingFilter' => $this->listingFilter($id),
        ];
    }

    /** 최상위 → 이 노드 순서 */
    private function chain(int $id): array
    {
        $out = [];
        for ($n = $this->nodes[$id] ?? null; $n; $n = $n['parent_id'] ? ($this->nodes[$n['parent_id']] ?? null) : null) array_unshift($out, $n);
        return $out;
    }

    public function vehicleType(int $id): ?string
    {
        foreach (array_reverse($this->chain($id)) as $n) {
            if ($n['vehicle_type']) return $n['vehicle_type'];
            $vt = $this->ruleValue($n['rule'] ?? null, 'vehicle_type');
            if ($vt) return $vt;
        }
        return null;
    }

    /**
     * 부모 → 자식 순서로 배치를 쌓는다. 같은 (필드, 쓰임새)는 자식 값으로 바꾸고, hidden 이면 뺀다.
     * inherit_fields=false 인 노드에서 새로 시작한다. 조건 노드(query · theme)에 쌓인 배치가 없으면
     * 같은 차량 유형의 최상위 primary(예: 올드카 → 중고차) 배치를 기준으로 쓴다.
     */
    public function effectiveFields(int $id): array
    {
        $acc = [];
        foreach ($this->chain($id) as $n) {
            if (! $n['inherit_fields']) $acc = [];
            foreach ($this->placements[$n['id']] ?? [] as $p) {
                $k = $p['field_key'] . '|' . $p['usage'];
                if ($p['hidden']) { unset($acc[$k]); continue; }
                $acc[$k] = $p;
            }
        }
        $node = $this->nodes[$id];
        if (! $acc && in_array($node['kind'], ['query', 'theme'], true) && ($vt = $this->vehicleType($id))) {
            $base = current(array_filter($this->children[0] ?? [], fn ($i) => $this->nodes[$i]['kind'] === 'primary' && $this->nodes[$i]['vehicle_type'] === $vt));
            if ($base) return $this->effectiveFields($base);
        }
        $out = array_fill_keys(config('category.usages', ['filter', 'register', 'list', 'detail']), []);
        foreach ($acc as $p) {
            $f = $this->fields[$p['field_key']] ?? null;
            if (! $f) continue;
            $out[$p['usage']][] = ['key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'unit' => $f['unit'], 'parent_key' => $f['parent_key'], 'options' => $f['options'] ?? [], 'required' => $p['required'], 'chip' => $p['chip'], 'quick_rail' => $p['quick_rail']];
        }
        return $out;
    }

    /**
     * 이 노드의 매물 목록을 고르는 조건(Meilisearch filter 문자열). primary = 자신 + 하위 primary 코드,
     * query · theme = 조건(now-N 은 올해 기준 연도로 바꿈), collection · shortcut = 없음(묶음 화면).
     */
    public function listingFilter(int $id): ?string
    {
        $n = $this->nodes[$id];
        if ($n['kind'] === 'primary') {
            $codes = []; $walk = function (int $i) use (&$walk, &$codes) { $codes[] = $this->nodes[$i]['code']; foreach ($this->children[$i] ?? [] as $c) if ($this->nodes[$c]['kind'] === 'primary') $walk($c); };
            $walk($id);
            return 'category IN [' . implode(', ', array_map(fn ($c) => '"' . $c . '"', $codes)) . ']';
        }
        if (in_array($n['kind'], ['query', 'theme'], true) && $n['rule']) return $this->ruleToFilter($n['rule']);
        return null;
    }

    private function ruleToFilter(array $rule): string
    {
        $join = isset($rule['any']) ? ' OR ' : ' AND ';
        $parts = array_map(function ($c) {
            if (isset($c['all']) || isset($c['any'])) return '(' . $this->ruleToFilter($c) . ')';
            $v = $this->resolve($c['value'] ?? null);
            $q = fn ($x) => is_numeric($x) ? (string) $x : '"' . str_replace('"', '\"', (string) $x) . '"';
            return match ($c['op']) {
                'in' => $c['field'] . ' IN [' . implode(', ', array_map($q, (array) $v)) . ']',
                'not_in' => 'NOT ' . $c['field'] . ' IN [' . implode(', ', array_map($q, (array) $v)) . ']',
                'between' => $c['field'] . ' ' . $q($v[0] ?? 0) . ' TO ' . $q($v[1] ?? 0),
                default => $c['field'] . ' ' . $c['op'] . ' ' . $q($v),
            };
        }, $rule['all'] ?? $rule['any'] ?? []);
        $parts = array_merge($parts, array_map(fn ($code) => 'NOT category = "' . $code . '"', $rule['exclude'] ?? []));
        $base = implode($join, $parts);
        if (! empty($rule['include'])) $base = '(' . $base . ') OR category IN [' . implode(', ', array_map(fn ($c) => '"' . $c . '"', $rule['include'])) . ']';
        return $base;
    }

    /** "now-25" → 올해-25 */
    private function resolve(mixed $v): mixed
    {
        if (is_string($v) && preg_match('/^now([+-]\d+)?$/', $v, $m)) return $this->year + (int) ($m[1] ?? 0);
        return is_array($v) ? array_map(fn ($x) => $this->resolve($x), $v) : $v;
    }

    private function ruleValue(?array $rule, string $field): ?string
    {
        foreach ($rule['all'] ?? [] as $c) if (($c['field'] ?? null) === $field && ($c['op'] ?? null) === '=') return (string) $c['value'];
        return null;
    }

    // ── 배포 전 검사 ─────────────────────────────────────────

    /** @return array<int, array{level:string, node:?string, code:string, message:string}> */
    public function validate(): array
    {
        $issues = [];
        $err = function (string $level, ?string $node, string $code, string $msg) use (&$issues) { $issues[] = ['level' => $level, 'node' => $node, 'code' => $code, 'message' => $msg]; };
        $cfg = fn ($k) => config("category.$k");
        $seen = [];
        foreach ($this->snap['nodes'] as $n) {
            $c = $n['code'];
            if (isset($seen[$c])) $err('error', $c, 'duplicate_code', "주소 이름 「{$c}」가 겹쳐요.");
            $seen[$c] = true;
            if (! preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $c)) $err('error', $c, 'bad_code', '주소 이름은 영문 소문자 · 숫자 · 하이픈만 쓸 수 있어요.');
            if (! in_array($n['kind'], $cfg('kinds'), true)) $err('error', $c, 'bad_kind', '노드 종류가 올바르지 않아요.');
            if (! in_array($n['status'], $cfg('statuses'), true)) $err('error', $c, 'bad_status', '상태 값이 올바르지 않아요.');
            if ($n['parent_id'] && ! isset($this->nodes[$n['parent_id']])) $err('error', $c, 'parent_missing', '부모 노드가 없어요.');
            // 순환
            $hops = 0; for ($p = $n['parent_id']; $p && $hops < 50; $p = $this->nodes[$p]['parent_id'] ?? null) { if ($p === $n['id']) { $err('error', $c, 'cycle', '부모를 따라가면 자기 자신으로 돌아와요.'); break; } $hops++; }
            $parent = $n['parent_id'] ? ($this->nodes[$n['parent_id']] ?? null) : null;
            if ($parent && $parent['kind'] === 'shortcut') $err('error', $c, 'under_shortcut', '바로가기 아래에는 노드를 둘 수 없어요.');
            if ($parent && in_array($n['status'], ['open', 'pilot'], true) && in_array($parent['status'], ['prep', 'closed'], true)) $err('warning', $c, 'hidden_by_parent', "부모 「{$parent['name']}」가 공개 전이라 사용자에게 보이지 않아요.");

            switch ($n['kind']) {
                case 'shortcut':
                    $t = $n['target_id'] ? ($this->nodes[$n['target_id']] ?? null) : null;
                    if (! $t) $err('error', $c, 'shortcut_target', '바로가기가 가리킬 노드를 골라 주세요.');
                    elseif ($t['kind'] === 'shortcut' || $t['id'] === $n['id']) $err('error', $c, 'shortcut_target', '바로가기는 다른 바로가기나 자기 자신을 가리킬 수 없어요.');
                    if (! empty($this->placements[$n['id']])) $err('error', $c, 'shortcut_fields', '바로가기에는 필드를 배치하지 않아요(가리키는 노드 것을 씀).');
                    break;
                case 'query': case 'theme':
                    $conds = $n['rule']['all'] ?? $n['rule']['any'] ?? [];
                    if (! $conds) $err('error', $c, 'rule_missing', '조건 노드에는 조건이 1개 이상 있어야 해요.');
                    foreach ($this->flatConds($conds) as $cond) {
                        if (! in_array($cond['op'] ?? '', $cfg('ops'), true)) $err('error', $c, 'rule_op', "조건 연산자 「" . ($cond['op'] ?? '') . "」를 쓸 수 없어요.");
                        $f = $cond['field'] ?? '';
                        if (! in_array($f, $cfg('base_fields'), true) && ! isset($this->fields[$f])) $err('error', $c, 'rule_field', "조건 칸 「{$f}」가 필드 사전에 없어요.");
                    }
                    foreach (array_merge($n['rule']['include'] ?? [], $n['rule']['exclude'] ?? []) as $code) if (! isset($this->byCode[$code])) $err('error', $c, 'rule_code', "포함/제외 카테고리 「{$code}」가 없어요.");
                    if (! $this->vehicleType($n['id'])) $err('warning', $c, 'rule_vehicle', '조건에 차량 유형(vehicle_type = …)이 없으면 모든 유형 매물이 섞여요.');
                    break;
                case 'collection':
                    if ($n['allow_listing']) $err('warning', $c, 'collection_listing', '묶음 노드는 매물을 직접 받지 않아요. 등록 허용을 꺼 주세요.');
                    break;
                case 'primary':
                    if (! $this->vehicleType($n['id'])) $err('error', $c, 'vehicle_type', '최상위 소속 노드에는 차량 유형이 있어야 해요.');
                    if ($parent && $parent['kind'] === 'primary' && $n['vehicle_type'] && $n['vehicle_type'] !== $this->vehicleType($parent['id'])) $err('warning', $c, 'vehicle_type_mismatch', '부모와 차량 유형이 달라요. 매물 원장이 갈라져요.');
                    break;
            }
            foreach ($this->placements[$n['id']] ?? [] as $p) {
                if (! isset($this->fields[$p['field_key']])) $err('error', $c, 'field_missing', "배치한 필드 「{$p['field_key']}」가 사전에 없어요.");
                if (! in_array($p['usage'], $cfg('usages'), true)) $err('error', $c, 'bad_usage', '필드 쓰임새 값이 올바르지 않아요.');
            }
            if (in_array($n['kind'], ['primary', 'query', 'theme'], true)) {
                $eff = $this->effectiveFields($n['id']);
                foreach ($eff as $usage => $list) {
                    $keys = array_column($list, 'key');
                    foreach ($list as $f) if ($f['parent_key'] && ! in_array($f['parent_key'], $keys, true)) $err('error', $c, 'parent_field', "「{$f['label']}」는 「" . ($this->fields[$f['parent_key']]['label'] ?? $f['parent_key']) . "」 뒤에 와야 해요({$usage}).");
                }
                if ($n['kind'] === 'primary' && $n['allow_listing'] && ! $eff['register']) $err('error', $c, 'no_register', '매물 등록을 허용했는데 등록 칸이 하나도 없어요.');
            }
        }
        return $issues;
    }

    private function flatConds(array $conds): array
    {
        $out = [];
        foreach ($conds as $c) { if (isset($c['all']) || isset($c['any'])) array_push($out, ...$this->flatConds($c['all'] ?? $c['any'])); else $out[] = $c; }
        return $out;
    }
}
