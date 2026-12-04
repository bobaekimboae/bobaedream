<?php
// 관리자 화면 목업(nuxt-admin/app/lib/category/engine.ts)이 PHP 엔진과 같은 답을 내는지 비교할 파일을 만든다.
// 사용: php tests/make-fixture.php  (smoke.sh 와 같은 환경변수로 시드한 뒤) → tests/fixtures/engine.json
require __DIR__ . '/../bootstrap/autoload.php';
$app = require __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$snap = BbCategory\Support\Snapshot::fromDraft();
$year = 2026;
$e = new BbCategory\Support\Engine($snap, $year);
$codes = array_column($snap['nodes'], 'code');
$all = config('category.statuses');
$out = ['year' => $year, 'snapshot' => $snap, 'tree' => ['open' => $e->tree(['open']), 'pilot' => $e->tree(['open', 'pilot'])], 'schema' => [], 'validate' => $e->validate()];
foreach ($codes as $c) $out['schema'][$c] = ['open' => $e->schema($c, ['open']), 'all' => $e->schema($c, $all)];
// 일부러 틀린 편집본도 같이 검사(검사 규칙 비교용)
$bad = $snap;
$bad['nodes'][] = ['id' => 9001, 'parent_id' => null, 'code' => 'Bad', 'name' => 'x', 'kind' => 'shortcut', 'vehicle_type' => null, 'status' => 'open', 'allow_listing' => false, 'show_main' => false, 'inherit_fields' => true, 'sort_order' => 99, 'rule' => null, 'target_id' => null, 'description' => null];
$bad['nodes'][] = ['id' => 9002, 'parent_id' => null, 'code' => 'theme-x', 'name' => 'y', 'kind' => 'theme', 'vehicle_type' => null, 'status' => 'open', 'allow_listing' => true, 'show_main' => false, 'inherit_fields' => true, 'sort_order' => 100, 'rule' => ['all' => [['field' => 'nope', 'op' => '~', 'value' => 1]], 'include' => ['ghost']], 'target_id' => null, 'description' => null];
$bad['placements'][] = ['category_id' => 9001, 'field_key' => 'maker', 'usage' => 'filter', 'required' => false, 'chip' => false, 'quick_rail' => false, 'hidden' => false, 'sort_order' => 1];
$out['validateBad'] = ['snapshot' => $bad, 'issues' => (new BbCategory\Support\Engine($bad, $year))->validate()];
file_put_contents(__DIR__ . '/fixtures/engine.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo "engine.json: " . count($codes) . " codes\n";
