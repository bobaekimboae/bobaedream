<?php

namespace BbCategory\Http\Controllers\Admin;

use BbCategory\Models\AuditLog;
use BbCategory\Models\Release;
use BbCategory\Support\Audit;
use BbCategory\Support\CategoryError;
use BbCategory\Support\Engine;
use BbCategory\Support\Snapshot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** 배포: 검사 → 편집본을 한 덩어리로 저장 → 지금 배포본 가리키기. 되돌리기는 가리키는 배포본만 바꾼다. */
class ReleaseController
{
    private function engine(array $snap): Engine
    {
        return new Engine($snap, (int) now('Asia/Seoul')->format('Y'));
    }

    public function validate()
    {
        $issues = $this->engine(Snapshot::fromDraft())->validate();
        return ['data' => ['errors' => count(array_filter($issues, fn ($i) => $i['level'] === 'error')), 'warnings' => count(array_filter($issues, fn ($i) => $i['level'] === 'warning')), 'issues' => $issues]];
    }

    public function index()
    {
        $current = DB::table('category_release_pointer')->where('id', 1)->value('release_id');
        return ['data' => ['current_id' => $current, 'releases' => Release::orderByDesc('version')->limit(50)->get(['id', 'version', 'note', 'published_by', 'published_at'])->map(fn ($r) => $r->toArray() + ['current' => $r->id === $current])]];
    }

    /** 배포본과 편집본이 다른지(노드 · 필드 · 배치 수) */
    public function diff()
    {
        $draft = Snapshot::fromDraft();
        $cur = Snapshot::current();
        $count = fn (?array $s) => $s ? ['nodes' => count($s['nodes']), 'fields' => count($s['fields']), 'placements' => count($s['placements'])] : null;
        return ['data' => ['changed' => ! $cur || json_encode($cur['data']) !== json_encode($draft), 'draft' => $count($draft), 'current' => $count($cur['data'] ?? null), 'release' => $cur['release'] ?? null]];
    }

    public function store(Request $r)
    {
        $v = $r->validate(['note' => ['nullable', 'string', 'max:200']]);
        $snap = Snapshot::fromDraft();
        $issues = $this->engine($snap)->validate();
        $errors = array_values(array_filter($issues, fn ($i) => $i['level'] === 'error'));
        if ($errors) throw new CategoryError("고칠 곳이 {$this->n($errors)}개 있어 배포하지 않았어요.", 'release_invalid', 422, [], $errors);
        $cur = Snapshot::current();
        if ($cur && json_encode($cur['data']) === json_encode($snap)) throw new CategoryError('지금 배포본과 바뀐 곳이 없어요.', 'release_unchanged', 409);
        $release = DB::transaction(function () use ($snap, $v, $r) {
            $rel = Release::create(['version' => (int) Release::max('version') + 1, 'snapshot' => json_encode($snap, JSON_UNESCAPED_UNICODE), 'note' => $v['note'] ?? null, 'published_by' => $r->attributes->get('actor'), 'published_at' => now()]);
            DB::table('category_release_pointer')->updateOrInsert(['id' => 1], ['release_id' => $rel->id, 'updated_at' => now()]);
            return $rel;
        });
        Audit::log($r, 'release.publish', 'v' . $release->version, null, ['note' => $release->note, 'warnings' => count($issues)]);
        return response()->json(['data' => ['id' => $release->id, 'version' => $release->version, 'published_at' => $release->published_at->toIso8601String(), 'warnings' => $issues]], 201);
    }

    private function n(array $a): int { return count($a); }

    /** 다른 배포본을 지금 배포본으로(되돌리기 · 다시 앞으로). 편집본은 건드리지 않는다. */
    public function activate(Request $r, Release $release)
    {
        $before = DB::table('category_release_pointer')->where('id', 1)->value('release_id');
        if ($before === $release->id) throw new CategoryError('이미 지금 배포본이에요.', 'release_current', 409);
        DB::table('category_release_pointer')->updateOrInsert(['id' => 1], ['release_id' => $release->id, 'updated_at' => now()]);
        Audit::log($r, 'release.activate', 'v' . $release->version, ['release_id' => $before], ['release_id' => $release->id]);
        return ['data' => ['current_id' => $release->id, 'version' => $release->version]];
    }

    public function audit(Request $r)
    {
        return ['data' => AuditLog::orderByDesc('id')->limit(min(200, max(1, (int) $r->query('limit', 50))))->get()];
    }
}
