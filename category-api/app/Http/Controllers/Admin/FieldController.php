<?php

namespace BbCategory\Http\Controllers\Admin;

use BbCategory\Models\CategoryField;
use BbCategory\Models\FieldDefinition;
use BbCategory\Support\Audit;
use BbCategory\Support\CategoryError;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** 필드 사전: 모든 차량 유형이 같이 쓰는 칸 정의. 배치는 CategoryController::replaceFields */
class FieldController
{
    public function index()
    {
        $used = CategoryField::selectRaw('field_id, count(distinct category_id) as n')->groupBy('field_id')->pluck('n', 'field_id');
        return ['data' => FieldDefinition::orderBy('id')->get()->map(fn ($f) => $f->toArray() + ['used_by' => (int) ($used[$f->id] ?? 0)])];
    }

    private function rules(?FieldDefinition $f): array
    {
        return [
            'key' => [$f ? 'prohibited' : 'required', 'string', 'max:40', 'regex:/^[a-z][a-z0-9_]*$/', 'unique:field_definitions,key', Rule::notIn(config('category.base_fields'))],
            'label' => [$f ? 'sometimes' : 'required', 'string', 'max:40'],
            'type' => [$f ? 'sometimes' : 'required', Rule::in(config('category.field_types'))],
            'unit' => ['nullable', 'string', 'max:10'],
            'parent_key' => ['nullable', 'string', 'exists:field_definitions,key'],
            'options' => ['nullable', 'array', 'max:500'],
            'options.*.value' => ['required', 'string', 'max:60'],
            'options.*.label' => ['required', 'string', 'max:60'],
            'options.*.parent' => ['nullable', 'string', 'max:60'],
        ];
    }

    private function check(array $v, ?FieldDefinition $f): void
    {
        $type = $v['type'] ?? $f?->type;
        if (in_array($type, ['select', 'multiselect'], true) && empty($v['options'] ?? $f?->options)) throw new CategoryError('선택형 필드는 선택지가 1개 이상 있어야 해요.', 'options_required', 422, ['options']);
        if (($v['parent_key'] ?? null) && $f && $v['parent_key'] === $f->key) throw new CategoryError('자기 자신을 앞 칸으로 고를 수 없어요.', 'parent_self', 422, ['parent_key']);
        $values = collect($v['options'] ?? [])->pluck('value');
        if ($values->duplicates()->isNotEmpty()) throw new CategoryError('선택지 값이 겹쳐요: ' . $values->duplicates()->first(), 'options_duplicate', 422, ['options']);
    }

    public function store(Request $r)
    {
        $v = $r->validate($this->rules(null));
        $this->check($v, null);
        $f = FieldDefinition::create($v);
        Audit::log($r, 'field.create', $f->key, null, $f->toArray());
        return response()->json(['data' => $f], 201);
    }

    public function update(Request $r, FieldDefinition $field)
    {
        $v = $r->validate($this->rules($field));
        $this->check($v, $field);
        $before = $field->toArray();
        $field->update($v);
        Audit::log($r, 'field.update', $field->key, $before, $field->fresh()->toArray());
        return ['data' => $field->fresh()];
    }

    public function destroy(Request $r, FieldDefinition $field)
    {
        if (CategoryField::where('field_id', $field->id)->exists()) throw new CategoryError('배치된 곳이 있어 지울 수 없어요. 먼저 배치에서 빼 주세요.', 'field_in_use', 409);
        if (FieldDefinition::where('parent_key', $field->key)->exists()) throw new CategoryError('이 칸을 앞 칸으로 쓰는 필드가 있어요.', 'field_is_parent', 409);
        $before = $field->toArray();
        $field->delete();
        Audit::log($r, 'field.delete', $before['key'], $before, null);
        return response()->noContent();
    }
}
