<?php

namespace BbCategory\Support;

use BbCategory\Models\Category;
use BbCategory\Models\CategoryField;
use BbCategory\Models\FieldDefinition;
use BbCategory\Models\Release;
use Illuminate\Support\Facades\DB;

/**
 * 편집본(표 3개)을 한 덩어리 배열로 만든다. 사용자 스키마 · 검사 · 배포 · 미리보기가 모두 이 배열만 본다.
 * 같은 모양을 nuxt-admin/app/lib/category/engine.ts 가 브라우저 목업에서 쓴다(모양을 바꾸면 둘 다 바꿀 것).
 */
final class Snapshot
{
    public static function fromDraft(): array
    {
        $fields = FieldDefinition::orderBy('id')->get();
        $keyById = $fields->pluck('key', 'id');
        return [
            'nodes' => Category::orderBy('sort_order')->orderBy('id')->get()->map(fn (Category $c) => [
                'id' => $c->id, 'parent_id' => $c->parent_id, 'code' => $c->code, 'name' => $c->name, 'kind' => $c->kind,
                'vehicle_type' => $c->vehicle_type, 'status' => $c->status, 'allow_listing' => $c->allow_listing,
                'show_main' => $c->show_main, 'inherit_fields' => $c->inherit_fields, 'sort_order' => $c->sort_order,
                'rule' => $c->rule, 'target_id' => $c->target_id, 'description' => $c->description,
            ])->values()->all(),
            'fields' => $fields->map(fn (FieldDefinition $f) => [
                'id' => $f->id, 'key' => $f->key, 'label' => $f->label, 'type' => $f->type, 'unit' => $f->unit,
                'parent_key' => $f->parent_key, 'options' => $f->options,
            ])->values()->all(),
            'placements' => CategoryField::orderBy('category_id')->orderBy('sort_order')->orderBy('id')->get()->map(fn (CategoryField $p) => [
                'category_id' => $p->category_id, 'field_key' => $keyById[$p->field_id] ?? null, 'usage' => $p->usage,
                'required' => $p->required, 'chip' => $p->chip, 'quick_rail' => $p->quick_rail, 'hidden' => $p->hidden, 'sort_order' => $p->sort_order,
            ])->values()->all(),
        ];
    }

    /** 지금 사용자에게 나가는 배포본(없으면 null) */
    public static function current(): ?array
    {
        $id = DB::table('category_release_pointer')->where('id', 1)->value('release_id');
        $r = $id ? Release::find($id) : null;
        return $r ? ['release' => ['id' => $r->id, 'version' => $r->version, 'published_at' => $r->published_at->toIso8601String()], 'data' => json_decode($r->snapshot, true)] : null;
    }
}
