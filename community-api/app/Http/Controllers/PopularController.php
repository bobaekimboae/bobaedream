<?php

namespace App\Http\Controllers;

use App\Community\Featured\FeaturedService;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;

/**
 * 사용자 화면 인기글. 응답 pinned · featured 는 관리자 지정, ranked 는 자동 순위(지정된 글 제외).
 * BD-APISERVER 의 GET /v1/articles/popular 에 featured · pinned 배열을 더하는 확장안과 같은 모양.
 */
class PopularController extends Controller
{
    public function __invoke(Request $r, FeaturedService $svc)
    {
        $in = $r->validate(['placement' => 'nullable|in:main,board', 'board' => 'required_if:placement,board|nullable|string|max:20', 'limit' => 'nullable|integer|min:1|max:30']);
        $placement = $in['placement'] ?? 'main';
        return ['data' => $svc->popular($placement, $placement === 'board' ? $in['board'] : null, (int) ($in['limit'] ?? 10)), 'message' => null];
    }
}
