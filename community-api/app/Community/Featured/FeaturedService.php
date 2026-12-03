<?php

namespace App\Community\Featured;

use App\Community\CommunityError;
use App\Models\FeaturedEntry;
use App\Models\FeaturedLog;
use App\Models\Post;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * DB와 FeaturedRules 사이. 규칙은 배열로 계산하고, 바뀐 행만 저장한다.
 * 같은 칸을 두 관리자가 동시에 고치지 못하게 칸 단위 잠금(PostgreSQL advisory lock)을 건다.
 */
class FeaturedService
{
    /** 관리자 역할. staff = 모든 자리, manager = 맡은 게시판 + 메인 요청. 없으면 403 */
    public function role(?User $user): array
    {
        $role = $user?->admin_role;
        if (! in_array($role, ['staff', 'manager'], true)) throw new CommunityError('관리자만 쓸 수 있어요.', 'forbidden', 403);
        $boards = $role === 'manager' ? DB::table('community_board_managers')->where('user_id', $user->id)->pluck('board')->all() : [];
        return [$role, $boards];
    }

    public function designate(User $user, array $in): array
    {
        [$role, $boards] = $this->role($user);
        $post = Post::withTrashed()->find($in['post_id']);
        $placement = $in['placement'];
        $board = $placement === 'main' ? null : ($in['board'] ?? ($post ? $post->board->value : null));
        return $this->locked($placement, $board, function () use ($user, $role, $boards, $post, $in, $placement, $board) {
            $now = now()->timestamp;
            $entries = $this->entriesFor($placement, $board, $post?->id);
            $r = FeaturedRules::designate($entries, $post ? $this->postArray($post) : null, [
                'postId' => $post?->id, 'placement' => $placement, 'board' => $board, 'mode' => $in['mode'],
                'hours' => (float) ($in['hours'] ?? FeaturedRules::DEFAULT_HOURS[$placement]),
                'startsAt' => isset($in['starts_at']) ? Carbon::parse($in['starts_at'])->timestamp : null,
                'displayTitle' => $in['display_title'] ?? '', 'notifyAuthor' => $in['notify_author'] ?? true,
                'actor' => $user->id, 'role' => $role, 'managedBoards' => $boards,
            ], $now, 0);
            if (! $r['ok']) throw new CommunityError($r['error'], $r['code'], match ($r['code']) { 'not_found' => 404, 'forbidden' => 403, 'duplicate' => 409, default => 422 });

            $row = $r['entry'];
            $model = FeaturedEntry::create([
                'post_id' => $row['postId'], 'placement' => $row['placement'], 'board' => $row['board'], 'mode' => $row['mode'],
                'position' => $row['position'], 'display_title' => $row['displayTitle'], 'notify_author' => $row['notifyAuthor'],
                'starts_at' => Carbon::createFromTimestamp($row['startsAt']), 'ends_at' => Carbon::createFromTimestamp($row['endsAt']),
                'status' => $row['status'], 'created_by' => $user->id, 'created_role' => $role,
            ]);
            $saved = $this->save(array_filter($r['entries'], fn ($e) => $e['id'] !== 0));
            $this->log($model->id, $user->id, $row['status'] === 'requested' ? 'request' : 'designate', $this->describe($row));
            if ($r['dropped']) $this->log($r['dropped']['id'], null, 'auto_drop', '칸이 꽉 차 자동으로 내려감');
            if ($r['replaced']) $this->log($r['replaced']['id'], $user->id, 'remove', '방식을 바꿈');
            return ['entry' => $model->fresh(), 'dropped_id' => $r['dropped']['id'] ?? null, 'changed' => $saved];
        });
    }

    public function update(User $user, FeaturedEntry $e, array $in): FeaturedEntry
    {
        $this->assertCanTouch($user, $e);
        if (! in_array($e->status, ['requested', 'scheduled', 'live'], true)) throw new CommunityError('끝났거나 해제된 지정은 고칠 수 없어요.', 'not_active', 409);
        if (isset($in['hours'])) {
            $h = (float) $in['hours'];
            if ($h <= 0 || $h > FeaturedRules::MAX_HOURS) throw new CommunityError('기간을 1~720시간으로 정해 주세요', 'invalid_hours', 422, ['hours']);
            $e->ends_at = $e->starts_at->copy()->addSeconds((int) round($h * 3600));
        }
        if (array_key_exists('display_title', $in)) $e->display_title = trim((string) $in['display_title']);
        if (array_key_exists('notify_author', $in)) $e->notify_author = (bool) $in['notify_author'];
        $e->save();
        $this->log($e->id, $user->id, 'update', '기간·표시 제목 수정');
        return $e;
    }

    public function remove(User $user, FeaturedEntry $e, string $reason = ''): FeaturedEntry
    {
        $this->assertCanTouch($user, $e);
        return $this->locked($e->placement, $e->board, function () use ($user, $e, $reason) {
            $e->update(['status' => 'removed', 'removed_reason' => mb_substr($reason ?: '관리자가 해제', 0, 80)]);
            $this->renumberSlot($e->placement, $e->board, $e->mode);
            $this->log($e->id, $user->id, 'remove', $e->removed_reason);
            return $e->fresh();
        });
    }

    /** ids: 칸 안 새 순서(노출 중·예약 항목 전부) */
    public function reorder(User $user, string $placement, ?string $board, string $mode, array $ids): array
    {
        [$role, $boards] = $this->role($user);
        if ($role === 'manager' && ($placement === 'main' || ! in_array($board, $boards, true))) throw new CommunityError('이 자리의 순서를 바꿀 권한이 없어요.', 'forbidden', 403);
        return $this->locked($placement, $board, function () use ($user, $placement, $board, $mode, $ids) {
            $now = now()->timestamp;
            $act = FeaturedRules::activeInSlot($this->entriesFor($placement, $board), ['placement' => $placement, 'board' => $board, 'mode' => $mode], $now);
            $current = array_column($act, 'id');
            $ids = array_map('intval', $ids);
            if (count($ids) !== count($current) || array_diff($current, $ids)) throw new CommunityError('지금 칸에 있는 항목을 모두 보내 주세요.', 'stale_order', 409, ['ids']);
            foreach ($ids as $i => $id) FeaturedEntry::whereKey($id)->update(['position' => $i + 1]);
            $this->log(null, $user->id, 'reorder', "{$placement}:" . ($board ?? '-') . ":{$mode} → " . implode(',', $ids));
            return FeaturedEntry::whereIn('id', $ids)->orderBy('position')->get()->all();
        });
    }

    /** 운영팀이 매니저의 메인 요청을 승인. 칸이 꽉 차면 가장 오래된 것이 내려간다. */
    public function approve(User $user, FeaturedEntry $e): array
    {
        [$role] = $this->role($user);
        if ($role !== 'staff') throw new CommunityError('운영팀만 승인할 수 있어요.', 'forbidden', 403);
        if ($e->status !== 'requested') throw new CommunityError('검토 중인 요청이 아니에요.', 'not_requested', 409);
        return $this->locked($e->placement, $e->board, function () use ($user, $e) {
            $now = now()->timestamp;
            $post = $e->post;
            if ($r = FeaturedRules::blockReason($post ? $this->postArray($post) : null, $e->placement)) throw new CommunityError($r, 'blocked', 422);
            $slot = ['placement' => $e->placement, 'board' => $e->board, 'mode' => $e->mode];
            $entries = $this->entriesFor($e->placement, $e->board);
            $dropped = FeaturedRules::willDrop($entries, $slot, $now);
            if ($dropped) {
                FeaturedEntry::whereKey($dropped['id'])->update(['status' => 'removed', 'removed_reason' => '칸이 꽉 차 자동으로 내려감']);
                $this->log($dropped['id'], null, 'auto_drop', '칸이 꽉 차 자동으로 내려감');
            }
            // 검토가 늦어져도 정한 기간만큼 노출되게 승인 시점부터 다시 센다
            $len = $e->ends_at->timestamp - $e->starts_at->timestamp;
            $start = max($now, $e->starts_at->timestamp);
            $e->update(['status' => $start > $now ? 'scheduled' : 'live', 'reviewed_by' => $user->id,
                'starts_at' => Carbon::createFromTimestamp($start), 'ends_at' => Carbon::createFromTimestamp($start + $len), 'position' => 999]);
            $this->renumberSlot($e->placement, $e->board, $e->mode);
            $this->log($e->id, $user->id, 'approve', '메인 요청 승인');
            return ['entry' => $e->fresh(), 'dropped_id' => $dropped['id'] ?? null];
        });
    }

    public function reject(User $user, FeaturedEntry $e, string $reason = ''): FeaturedEntry
    {
        [$role] = $this->role($user);
        if ($role !== 'staff') throw new CommunityError('운영팀만 반려할 수 있어요.', 'forbidden', 403);
        if ($e->status !== 'requested') throw new CommunityError('검토 중인 요청이 아니에요.', 'not_requested', 409);
        $e->update(['status' => 'rejected', 'reviewed_by' => $user->id, 'removed_reason' => mb_substr($reason ?: '반려', 0, 80)]);
        $this->log($e->id, $user->id, 'reject', $e->removed_reason);
        return $e;
    }

    /** 스케줄러(1분마다): 예약 → 노출 중 → 기간 끝남을 저장하고, 신고·블라인드·삭제된 글을 자동 해제 */
    public function tick(): array
    {
        $now = now()->timestamp;
        $rows = FeaturedEntry::with('post')->whereIn('status', ['requested', 'scheduled', 'live'])->get();
        $ended = $started = $removed = 0;
        $slots = [];
        foreach ($rows as $m) {
            $e = $this->entryArray($m);
            $r = FeaturedRules::blockReason($m->post ? $this->postArray($m->post) : null, $m->placement);
            if ($r) {
                $m->update(['status' => 'removed', 'removed_reason' => "{$r}이라 자동 해제"]);
                $this->log($m->id, null, 'auto_remove', "{$r}이라 자동 해제");
                $removed++; $slots[FeaturedRules::slotKey($e)] = $e; continue;
            }
            $s = FeaturedRules::effectiveStatus($e, $now);
            if ($s !== $m->status && $m->status !== 'requested') {
                $m->update(['status' => $s]);
                if ($s === 'ended') { $ended++; $this->log($m->id, null, 'end', '기간 끝남'); $slots[FeaturedRules::slotKey($e)] = $e; }
                else $started++;
            }
        }
        foreach ($slots as $e) $this->renumberSlot($e['placement'], $e['board'], $e['mode']);
        return compact('started', 'ended', 'removed');
    }

    /** 사용자 화면: GET /community/popular */
    public function popular(string $placement, ?string $board, int $limit = 10): array
    {
        $now = now()->timestamp;
        $entries = $this->entriesFor($placement, $board);
        $q = Post::query()->where('status', 'published')->where('created_at', '>=', now()->subHours(72));
        if ($placement === 'board') $q->where('board', $board);
        $liveIds = array_column(array_filter($entries, fn ($e) => FeaturedRules::effectiveStatus($e, $now) === 'live'), 'postId');
        $models = $q->get()->merge(Post::withTrashed()->whereIn('id', $liveIds)->get())->keyBy('id');
        $posts = $models->map(fn ($p) => $this->postArray($p))->values()->all();
        $res = FeaturedRules::popular($entries, $posts, $placement, $board, $now, $limit);
        $card = fn (array $p, ?array $e = null) => [
            'id' => $p['id'], 'board' => $p['board'],
            'title' => ($e['displayTitle'] ?? '') !== '' ? $e['displayTitle'] : $models[$p['id']]->title,
            'likes' => $p['like'], 'comments' => $p['cmt'], 'views' => $p['view'],
            'recommendation_score' => FeaturedRules::score($p, $now),
            'created_at' => Carbon::createFromTimestamp($p['createdAt'])->toIso8601String(),
        ];
        $pick = fn (array $list, string $badge) => array_map(fn ($x) => [...$card($x['post'], $x['entry']), 'badge' => $badge,
            'position' => $x['entry']['position'], 'ends_at' => Carbon::createFromTimestamp($x['entry']['endsAt'])->toIso8601String()], $list);
        return [
            'placement' => $placement, 'board' => $board,
            'pinned' => $pick($res['pinned'], '순위 고정'),
            'featured' => $pick($res['featured'], '운영자 추천'),
            'ranked' => array_map(fn ($p) => $card($p), $res['ranked']),
            'generated_at' => now()->toIso8601String(),
        ];
    }

    // ---- 내부 ----

    private function assertCanTouch(User $user, FeaturedEntry $e): void
    {
        [$role, $boards] = $this->role($user);
        if ($role === 'staff') return;
        $own = $e->placement === 'board' && in_array($e->board, $boards, true);
        $ownRequest = $e->placement === 'main' && $e->status === 'requested' && $e->created_by === $user->id;
        if (! $own && ! $ownRequest) throw new CommunityError('이 지정을 고칠 권한이 없어요.', 'forbidden', 403);
    }

    private function locked(string $placement, ?string $board, callable $fn): mixed
    {
        return DB::transaction(function () use ($placement, $board, $fn) {
            if (DB::getDriverName() === 'pgsql') DB::select('select pg_advisory_xact_lock(?)', [crc32("featured:{$placement}:" . ($board ?? '-'))]);
            return $fn();
        });
    }

    /** 같은 자리(main 또는 그 게시판)의 살아 있는 항목 + 그 글의 다른 자리 항목 */
    private function entriesFor(string $placement, ?string $board, ?int $postId = null): array
    {
        return FeaturedEntry::query()->whereIn('status', ['requested', 'scheduled', 'live'])
            ->where(fn ($q) => $q->where(fn ($w) => $w->where('placement', $placement)->where('board', $board))
                ->when($postId, fn ($w) => $w->orWhere('post_id', $postId)))
            ->get()->map(fn ($m) => $this->entryArray($m))->all();
    }

    private function save(array $entries): int
    {
        $n = 0;
        foreach ($entries as $e) {
            $m = FeaturedEntry::find($e['id']);
            if (! $m) continue;
            $m->fill(['position' => $e['position'], 'status' => $e['status'], 'removed_reason' => $e['removedReason'] ?? $m->removed_reason]);
            if ($m->isDirty()) { $m->save(); $n++; }
        }
        return $n;
    }

    private function renumberSlot(string $placement, ?string $board, string $mode): void
    {
        $slot = ['placement' => $placement, 'board' => $board, 'mode' => $mode];
        $this->save(FeaturedRules::renumber($this->entriesFor($placement, $board), $slot, now()->timestamp));
    }

    private function entryArray(FeaturedEntry $m): array
    {
        return ['id' => $m->id, 'postId' => $m->post_id, 'placement' => $m->placement, 'board' => $m->board, 'mode' => $m->mode,
            'position' => $m->position, 'displayTitle' => $m->display_title, 'notifyAuthor' => $m->notify_author,
            'startsAt' => $m->starts_at->timestamp, 'endsAt' => $m->ends_at->timestamp, 'status' => $m->status,
            'createdBy' => $m->created_by, 'createdRole' => $m->created_role, 'createdAt' => $m->created_at->timestamp,
            'removedReason' => $m->removed_reason];
    }

    public function postArray(Post $p): array
    {
        $flags = [];
        if ($p->trashed() || $p->status === 'deleted') $flags[] = 'deleted';
        if ($p->status === 'hidden') $flags[] = 'blind';
        if ($p->report_pending) $flags[] = 'report';
        if ($p->adult) $flags[] = 'adult';
        if ($p->politics) $flags[] = 'politics';
        return ['id' => $p->id, 'board' => $p->board->value, 'like' => (int) $p->likes, 'cmt' => (int) $p->comments,
            'view' => (int) $p->views, 'createdAt' => $p->created_at->timestamp, 'flags' => $flags];
    }

    private function log(?int $entryId, ?int $actorId, string $action, string $detail): void
    {
        FeaturedLog::create(['entry_id' => $entryId, 'actor_id' => $actorId, 'action' => $action, 'detail' => mb_substr($detail, 0, 200)]);
    }

    private function describe(array $e): string
    {
        $where = $e['placement'] === 'main' ? '메인' : "게시판 {$e['board']}";
        $mode = $e['mode'] === 'pinned' ? '순위 고정' : '운영자 추천';
        return "{$where} · {$mode} · " . round(($e['endsAt'] - $e['startsAt']) / 3600) . '시간';
    }
}
