<?php

namespace BbCategory\Database\Seeders;

use BbCategory\Models\Category;
use BbCategory\Models\CategoryField;
use BbCategory\Models\FieldDefinition;
use BbCategory\Models\Release;
use BbCategory\Support\Engine;
use BbCategory\Support\Snapshot;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** database/data/seed.json(관리자 목업과 같은 파일)으로 편집본을 채우고 v1 을 배포한다. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $seed = json_decode(file_get_contents(__DIR__ . '/../data/seed.json'), true, flags: JSON_THROW_ON_ERROR);
        DB::transaction(function () use ($seed) {
            foreach ($seed['fields'] as $f) FieldDefinition::create(['key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'unit' => $f['unit'] ?? null, 'parent_key' => $f['parent_key'] ?? null, 'options' => $f['options'] ?? null]);
            $fieldId = FieldDefinition::pluck('id', 'key');
            $order = [];
            foreach ($seed['nodes'] as $n) {
                $parent = $n['parent'] ?? null;
                $order[$parent ?? ''] = ($order[$parent ?? ''] ?? 0) + 1;
                Category::create(['code' => $n['code'], 'name' => $n['name'], 'kind' => $n['kind'], 'vehicle_type' => $n['vehicle_type'] ?? null, 'status' => $n['status'] ?? 'prep',
                    'allow_listing' => $n['allow_listing'] ?? false, 'show_main' => $n['show_main'] ?? false, 'inherit_fields' => $n['inherit_fields'] ?? true,
                    'rule' => $n['rule'] ?? null, 'description' => $n['description'] ?? null, 'sort_order' => $order[$parent ?? '']]);
            }
            $id = Category::pluck('id', 'code');
            foreach ($seed['nodes'] as $n) {
                Category::where('code', $n['code'])->update(['parent_id' => isset($n['parent']) ? $id[$n['parent']] : null, 'target_id' => isset($n['target']) ? $id[$n['target']] : null]);
                $k = [];
                foreach ($n['fields'] ?? [] as $p) {
                    $k[$p['usage']] = ($k[$p['usage']] ?? 0) + 1;
                    CategoryField::create(['category_id' => $id[$n['code']], 'field_id' => $fieldId[$p['key']], 'usage' => $p['usage'], 'required' => $p['required'] ?? false, 'chip' => $p['chip'] ?? false, 'quick_rail' => $p['quick_rail'] ?? false, 'hidden' => $p['hidden'] ?? false, 'sort_order' => $k[$p['usage']]]);
                }
            }
            $snap = Snapshot::fromDraft();
            $errors = array_filter((new Engine($snap, (int) now('Asia/Seoul')->format('Y')))->validate(), fn ($i) => $i['level'] === 'error');
            if ($errors) throw new RuntimeException('초기값 검사 실패: ' . json_encode(array_values($errors), JSON_UNESCAPED_UNICODE));
            $rel = Release::create(['version' => 1, 'snapshot' => json_encode($snap, JSON_UNESCAPED_UNICODE), 'note' => '초기값(부의장 설계 v1 · 허브 결정)', 'published_by' => '초기값', 'published_at' => now()]);
            DB::table('category_release_pointer')->insert(['id' => 1, 'release_id' => $rel->id, 'updated_at' => now()]);
        });
    }
}
