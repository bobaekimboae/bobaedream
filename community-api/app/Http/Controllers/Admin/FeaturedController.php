<?php

namespace App\Http\Controllers\Admin;

use App\Community\Featured\FeaturedService;
use App\Models\FeaturedEntry;
use App\Models\FeaturedLog;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;

/** 관리자 인기글 지정. 화면 nuxt-admin/app/stores/featured.ts 의 동작과 1:1. 응답은 BD-APISERVER 모양 { data, message } */
class FeaturedController extends Controller
{
    public function __construct(private FeaturedService $svc) {}

    public function index(Request $r)
    {
        $this->svc->role($r->user());
        $q = FeaturedEntry::with(['post:id,board,title,likes,comments,views,status', 'creator:id,nickname'])->latest('id');
        foreach (['placement', 'board', 'mode'] as $k) if ($r->filled($k)) $q->where($k, $r->input($k));
        // status 는 쉼표로 여러 개(status=requested,scheduled,live), active=1 은 살아 있는 지정 전부
        if ($r->boolean('active')) $q->whereIn('status', ['requested', 'scheduled', 'live']);
        elseif ($r->filled('status')) $q->whereIn('status', array_filter(explode(',', (string) $r->input('status'))));
        return ['data' => $q->limit(min(200, (int) $r->input('limit', 100)))->get()->map(fn ($e) => $this->shape($e)), 'message' => null];
    }

    public function store(Request $r)
    {
        $in = $r->validate([
            'post_id' => 'required|integer', 'placement' => 'required|in:main,board', 'board' => 'nullable|string|max:20',
            'mode' => 'required|in:featured,pinned', 'hours' => 'nullable|numeric', 'starts_at' => 'nullable|date',
            'display_title' => 'nullable|string|max:40', 'notify_author' => 'nullable|boolean',
        ]);
        $res = $this->svc->designate($r->user(), $in);
        $msg = $res['entry']->status === 'requested' ? '메인 검토 요청을 보냈어요.' : ($res['dropped_id'] ? '지정했어요. 칸이 꽉 차 가장 오래된 지정이 내려갔어요.' : '지정했어요.');
        return response()->json(['data' => [...$this->shape($res['entry']->load('post', 'creator')), 'dropped_id' => $res['dropped_id']], 'message' => $msg], 201);
    }

    public function update(Request $r, FeaturedEntry $entry)
    {
        $in = $r->validate(['hours' => 'nullable|numeric', 'display_title' => 'nullable|string|max:40', 'notify_author' => 'nullable|boolean']);
        return ['data' => $this->shape($this->svc->update($r->user(), $entry, $in)), 'message' => '고쳤어요.'];
    }

    public function destroy(Request $r, FeaturedEntry $entry)
    {
        $e = $this->svc->remove($r->user(), $entry, (string) $r->input('reason', ''));
        return ['data' => $this->shape($e), 'message' => '해제했어요.'];
    }

    public function reorder(Request $r)
    {
        $in = $r->validate(['placement' => 'required|in:main,board', 'board' => 'nullable|string|max:20', 'mode' => 'required|in:featured,pinned', 'ids' => 'required|array', 'ids.*' => 'integer']);
        $board = $in['placement'] === 'main' ? null : ($in['board'] ?? null);
        $list = $this->svc->reorder($r->user(), $in['placement'], $board, $in['mode'], $in['ids']);
        return ['data' => array_map(fn ($e) => $this->shape($e), $list), 'message' => '순서를 바꿨어요.'];
    }

    public function approve(Request $r, FeaturedEntry $entry)
    {
        $res = $this->svc->approve($r->user(), $entry);
        return ['data' => [...$this->shape($res['entry']), 'dropped_id' => $res['dropped_id']], 'message' => '승인했어요.'];
    }

    public function reject(Request $r, FeaturedEntry $entry)
    {
        return ['data' => $this->shape($this->svc->reject($r->user(), $entry, (string) $r->input('reason', ''))), 'message' => '반려했어요.'];
    }

    public function logs(Request $r)
    {
        $this->svc->role($r->user());
        $rows = FeaturedLog::query()->latest('id')->limit(min(200, (int) $r->input('limit', 50)))->get(['id', 'entry_id', 'actor_id', 'action', 'detail', 'created_at']);
        return ['data' => $rows, 'message' => null];
    }

    private function shape(FeaturedEntry $e): array
    {
        return [
            'id' => $e->id, 'post_id' => $e->post_id, 'post_title' => $e->post?->title, 'placement' => $e->placement, 'board' => $e->board,
            'mode' => $e->mode, 'position' => $e->position, 'display_title' => $e->display_title, 'notify_author' => $e->notify_author,
            'starts_at' => $e->starts_at->toIso8601String(), 'ends_at' => $e->ends_at->toIso8601String(), 'status' => $e->status,
            'created_by' => $e->created_by, 'created_by_name' => $e->creator?->nickname, 'created_role' => $e->created_role,
            'reviewed_by' => $e->reviewed_by, 'removed_reason' => $e->removed_reason,
            'created_at' => $e->created_at?->toIso8601String(),
            'post' => $e->post ? ['board' => $e->post->board, 'likes' => $e->post->likes, 'comments' => $e->post->comments, 'views' => $e->post->views, 'status' => $e->post->status] : null,
        ];
    }
}
