<?php

namespace BbCategory\Http\Controllers;

use BbCategory\Support\CategoryError;
use BbCategory\Support\Engine;
use BbCategory\Support\Snapshot;
use Illuminate\Http\Request;

/** 사용자 화면용: 지금 배포본만 읽는다. ?pilot=1 이면 시범(pilot) 노드도 보인다. */
class PublicCategoryController
{
    private function load(Request $r): array
    {
        $cur = Snapshot::current() ?? throw new CategoryError('아직 배포된 카테고리가 없어요.', 'no_release', 503);
        $statuses = $r->boolean('pilot') ? ['open', 'pilot'] : ['open'];
        return [$cur, new Engine($cur['data'], (int) now('Asia/Seoul')->format('Y')), $statuses];
    }

    public function tree(Request $r)
    {
        [$cur, $engine, $statuses] = $this->load($r);
        return ['data' => ['release' => $cur['release'], 'tree' => $engine->tree($statuses)]];
    }

    public function schema(Request $r, string $code)
    {
        [$cur, $engine, $statuses] = $this->load($r);
        $schema = $engine->schema($code, $statuses) ?? throw new CategoryError('없거나 공개 전인 카테고리예요.', 'not_found', 404);
        return ['data' => $schema + ['release' => $cur['release']]];
    }
}
