<?php

namespace BbCategory\Http\Controllers\Admin;

use BbCategory\Models\Category;
use BbCategory\Models\CategoryField;
use BbCategory\Models\FieldDefinition;
use BbCategory\Support\Audit;
use BbCategory\Support\CategoryError;
use BbCategory\Support\Engine;
use BbCategory\Support\Snapshot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** 편집본 노드 · 필드 배치. 바꿔도 사용자 화면은 그대로이고, 배포(ReleaseController)해야 나간다. */
class CategoryController
{
    public function index()
    {
        $counts = CategoryField::selectRaw('category_id, count(*) as n')->groupBy('category_id')->pluck('n', 'category_id');
        return ['data' => Category::orderBy('sort_order')->orderBy('id')->get()->map(fn ($c) => $c->toArray() + ['field_count' => (int) ($counts[$c->id] ?? 0)])];
    }

    private function rules(?Category $c): array
    {
        return [
            'parent_id' => ['nullable', 'integer', 'exists:categories,id'],
            'code' => [$c ? 'sometimes' : 'required', 'string', 'max:60', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('categories', 'code')->ignore($c?->id)],
            'name' => [$c ? 'sometimes' : 'required', 'string', 'max:40'],
            'kind' => [$c ? 'sometimes' : 'required', Rule::in(config('category.kinds'))],
            'vehicle_type' => ['nullable', Rule::in(config('category.vehicle_types'))],
            'status' => ['sometimes', Rule::in(config('category.statuses'))],
            'allow_listing' => ['sometimes', 'boolean'],
            'show_main' => ['sometimes', 'boolean'],
            'inherit_fields' => ['sometimes', 'boolean'],
            'rule' => ['nullable', 'array'],
            'target_id' => ['nullable', 'integer', 'exists:categories,id'],
            'description' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function store(Request $r)
    {
        $v = $r->validate($this->rules(null));
        $v['sort_order'] = (int) Category::where('parent_id', $v['parent_id'] ?? null)->max('sort_order') + 1;
        $c = Category::create($v);
        Audit::log($r, 'category.create', $c->code, null, $c->toArray());
        return response()->json(['data' => $c->fresh()], 201);
    }

    public function update(Request $r, Category $category)
    {
        $v = $r->validate($this->rules($category));
        if (array_key_exists('parent_id', $v) && $v['parent_id']) {
            for ($p = Category::find($v['parent_id']); $p; $p = $p->parent_id ? Category::find($p->parent_id) : null) {
                if ($p->id === $category->id) throw new CategoryError('자기 자신이나 하위 노드 아래로 옮길 수 없어요.', 'cycle', 422, ['parent_id']);
            }
        }
        $before = $category->toArray();
        $category->update($v);
        Audit::log($r, 'category.update', $category->code, $before, $category->fresh()->toArray());
        return ['data' => $category->fresh()];
    }

    public function destroy(Request $r, Category $category)
    {
        if (Category::where('parent_id', $category->id)->exists()) throw new CategoryError('하위 노드가 있으면 지울 수 없어요. 먼저 옮기거나 지워 주세요.', 'has_children', 409);
        if (Category::where('target_id', $category->id)->exists()) throw new CategoryError('이 노드를 가리키는 바로가기가 있어요.', 'has_shortcut', 409);
        if ($category->status === 'open') throw new CategoryError('공개 중인 노드는 지울 수 없어요. 먼저 닫기(closed)로 바꿔 주세요.', 'is_open', 409);
        $before = $category->toArray();
        $category->delete();
        Audit::log($r, 'category.delete', $before['code'], $before, null);
        return response()->noContent();
    }

    /** 같은 부모 아래 순서 바꾸기: { parent_id, ids:[...] } */
    public function reorder(Request $r)
    {
        $v = $r->validate(['parent_id' => ['nullable', 'integer'], 'ids' => ['required', 'array', 'min:1'], 'ids.*' => ['integer']]);
        $siblings = Category::where('parent_id', $v['parent_id'] ?? null)->pluck('id')->sort()->values()->all();
        $ids = collect($v['ids'])->sort()->values()->all();
        if ($siblings !== $ids) throw new CategoryError('같은 부모 아래 노드를 빠짐없이 보내 주세요.', 'reorder_mismatch', 422, ['ids']);
        DB::transaction(fn () => collect($v['ids'])->each(fn ($id, $i) => Category::where('id', $id)->update(['sort_order' => $i + 1])));
        Audit::log($r, 'category.reorder', 'parent:' . ($v['parent_id'] ?? 'root'), null, ['ids' => $v['ids']]);
        return response()->noContent();
    }

    public function fields(Category $category)
    {
        $keys = FieldDefinition::pluck('key', 'id');
        return ['data' => CategoryField::where('category_id', $category->id)->orderBy('usage')->orderBy('sort_order')->get()
            ->map(fn ($p) => ['field_key' => $keys[$p->field_id], 'usage' => $p->usage, 'required' => $p->required, 'chip' => $p->chip, 'quick_rail' => $p->quick_rail, 'hidden' => $p->hidden, 'sort_order' => $p->sort_order])];
    }

    /** 배치 통째로 바꾸기: { items:[{field_key, usage, required?, chip?, quick_rail?, hidden?}] } — 쓰임새마다 보낸 순서가 순서 */
    public function replaceFields(Request $r, Category $category)
    {
        $v = $r->validate([
            'items' => ['present', 'array'],
            'items.*.field_key' => ['required', 'string', 'exists:field_definitions,key'],
            'items.*.usage' => ['required', Rule::in(config('category.usages'))],
            'items.*.required' => ['sometimes', 'boolean'], 'items.*.chip' => ['sometimes', 'boolean'],
            'items.*.quick_rail' => ['sometimes', 'boolean'], 'items.*.hidden' => ['sometimes', 'boolean'],
        ]);
        if ($category->kind === 'shortcut' && $v['items']) throw new CategoryError('바로가기에는 필드를 배치하지 않아요.', 'shortcut_fields', 422, ['items']);
        $dupe = collect($v['items'])->map(fn ($i) => $i['field_key'] . '|' . $i['usage'])->duplicates();
        if ($dupe->isNotEmpty()) throw new CategoryError('같은 쓰임새에 같은 필드를 두 번 넣었어요: ' . $dupe->first(), 'duplicate_field', 422, ['items']);
        $ids = FieldDefinition::pluck('id', 'key');
        $before = $this->fields($category)['data']->all();
        DB::transaction(function () use ($category, $v, $ids) {
            CategoryField::where('category_id', $category->id)->delete();
            $order = [];
            foreach ($v['items'] as $i) {
                $order[$i['usage']] = ($order[$i['usage']] ?? 0) + 1;
                CategoryField::create(['category_id' => $category->id, 'field_id' => $ids[$i['field_key']], 'usage' => $i['usage'], 'required' => $i['required'] ?? false, 'chip' => $i['chip'] ?? false, 'quick_rail' => $i['quick_rail'] ?? false, 'hidden' => $i['hidden'] ?? false, 'sort_order' => $order[$i['usage']]]);
            }
        });
        Audit::log($r, 'category.fields', $category->code, ['items' => $before], ['items' => $v['items']]);
        return $this->fields($category);
    }

    /** 편집본 그대로 사용자 스키마를 미리 본다(상태와 상관없이 모두 보임) */
    public function preview(string $code)
    {
        $engine = new Engine(Snapshot::fromDraft(), (int) now('Asia/Seoul')->format('Y'));
        $schema = $engine->schema($code, config('category.statuses')) ?? throw new CategoryError('없는 카테고리예요.', 'not_found', 404);
        return ['data' => $schema];
    }
}
