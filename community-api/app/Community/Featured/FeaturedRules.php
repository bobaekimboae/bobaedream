<?php

namespace App\Community\Featured;

/**
 * 인기글 지정 규칙. 관리자 화면 nuxt-admin/app/lib/featured.ts 와 한 줄씩 같은 순수 함수.
 * DB를 모르고 배열만 다룬다(시각은 초 단위 정수). tests/featured-rules.php 가 같은 8가지 시험을 돌린다.
 *
 * entry: id, postId, placement(main|board), board(?string), mode(featured|pinned), position,
 *        displayTitle, notifyAuthor, startsAt, endsAt, status, createdBy, createdRole, createdAt, removedReason?
 * post:  id, board, like, cmt, view, createdAt, flags(string[]: report|blind|deleted|adult|politics)
 */
final class FeaturedRules
{
    public const HOUR = 3600;
    public const LIMITS = ['main' => ['featured' => 3, 'pinned' => 2], 'board' => ['featured' => 6, 'pinned' => 2]];
    public const DEFAULT_HOURS = ['main' => 24, 'board' => 72];
    public const MAX_HOURS = 720;
    private const ACTIVE = ['live', 'scheduled'];

    /** 자동 순위 점수: 추천×3 + 댓글×2 + 조회÷100, 24시간마다 절반 */
    public static function score(array $p, int $now): int
    {
        $hours = max(0, ($now - $p['createdAt']) / self::HOUR);
        return (int) round(($p['like'] * 3 + $p['cmt'] * 2 + $p['view'] / 100) * (0.5 ** ($hours / 24)));
    }

    public static function blockReason(?array $p, string $placement): ?string
    {
        if (! $p) return '삭제된 글';
        $f = $p['flags'] ?? [];
        if (in_array('deleted', $f, true)) return '삭제된 글';
        if (in_array('blind', $f, true)) return '블라인드 처리된 글';
        if (in_array('report', $f, true)) return '신고 처리 중인 글';
        if ($placement === 'main' && in_array('adult', $f, true)) return '성인·후방주의 글은 메인에 올릴 수 없어요';
        return null;
    }

    /** 자동 순위 후보: 추천 20 이상 · 72시간 이내 · 메인은 정치 제외 */
    public static function autoEligible(array $p, string $placement, int $now): bool
    {
        if (self::blockReason($p, $placement)) return false;
        if ($p['like'] < 20 || $now - $p['createdAt'] > 72 * self::HOUR) return false;
        return ! ($placement === 'main' && in_array('politics', $p['flags'] ?? [], true));
    }

    public static function effectiveStatus(array $e, int $now): string
    {
        if (in_array($e['status'], self::ACTIVE, true)) {
            if ($now >= $e['endsAt']) return 'ended';
            return $now >= $e['startsAt'] ? 'live' : 'scheduled';
        }
        return $e['status'];
    }

    public static function slotKey(array $s): string
    {
        return $s['placement'] . ':' . ($s['board'] ?? '-') . ':' . $s['mode'];
    }

    public static function activeInSlot(array $entries, array $slot, int $now): array
    {
        $key = self::slotKey($slot);
        $out = array_values(array_filter($entries, fn ($e) => self::slotKey($e) === $key && in_array(self::effectiveStatus($e, $now), self::ACTIVE, true)));
        usort($out, fn ($a, $b) => $a['position'] <=> $b['position']);
        return $out;
    }

    /** 칸이 꽉 찼을 때 내려갈 항목(가장 먼저 지정된 것) */
    public static function willDrop(array $entries, array $slot, int $now): ?array
    {
        $act = self::activeInSlot($entries, $slot, $now);
        if (count($act) < self::LIMITS[$slot['placement']][$slot['mode']]) return null;
        usort($act, fn ($a, $b) => [$a['createdAt'], $a['id']] <=> [$b['createdAt'], $b['id']]);
        return $act[0] ?? null;
    }

    public static function renumber(array $entries, array $slot, int $now): array
    {
        $order = array_column(self::activeInSlot($entries, $slot, $now), 'id');
        return array_map(function ($e) use ($order) {
            $i = array_search($e['id'], $order, true);
            if ($i !== false) $e['position'] = $i + 1;
            return $e;
        }, $entries);
    }

    /**
     * 지정. 매니저가 메인에 올리면 「메인 검토 중」 요청이 된다.
     * input: postId, placement, board?, mode, hours, startsAt?, displayTitle?, notifyAuthor?, actor(int), role(staff|manager), managedBoards(string[])
     * 결과: ['ok'=>bool, 'error'?, 'code'?, 'entry'?, 'dropped'?, 'replaced'?, 'entries'=>array]
     */
    public static function designate(array $entries, ?array $post, array $in, int $now, int $nextId): array
    {
        $fail = fn (string $msg, string $code) => ['ok' => false, 'error' => $msg, 'code' => $code, 'entries' => $entries];
        if (! $post) return $fail('글을 찾을 수 없어요', 'not_found');
        if ($r = self::blockReason($post, $in['placement'])) return $fail($r, 'blocked');
        if (! ($in['hours'] >= 1) || $in['hours'] > self::MAX_HOURS) return $fail('기간을 1~720시간으로 정해 주세요', 'invalid_hours');
        $board = $in['placement'] === 'main' ? null : ($in['board'] ?? $post['board']);
        if ($in['placement'] === 'board' && $board !== $post['board']) return $fail('그 게시판의 글이 아니에요', 'board_mismatch');
        if ($in['role'] === 'manager' && $in['placement'] === 'board' && ! in_array($board, $in['managedBoards'] ?? [], true)) {
            return $fail('내 게시판 글만 지정할 수 있어요', 'forbidden');
        }
        $dup = null;
        foreach ($entries as $e) {
            if ($e['postId'] === $post['id'] && $e['placement'] === $in['placement'] && $e['board'] === $board
                && in_array(self::effectiveStatus($e, $now), ['live', 'scheduled', 'requested'], true)) { $dup = $e; break; }
        }
        if ($dup && ($dup['mode'] === $in['mode'] || $dup['status'] === 'requested')) return $fail('이미 지정된 글이에요', 'duplicate');

        $startsAt = ($in['startsAt'] ?? 0) > $now ? (int) $in['startsAt'] : $now;
        $slot = ['placement' => $in['placement'], 'board' => $board, 'mode' => $in['mode']];
        $requested = $in['role'] === 'manager' && $in['placement'] === 'main';
        $next = $entries;
        $replaced = null;
        // 같은 자리에서 방식만 바꾸면(추천 ↔ 고정) 예전 지정은 내린다
        if ($dup) {
            $replaced = [...$dup, 'status' => 'removed', 'removedReason' => '방식을 바꿈'];
            $next = self::renumber(self::replace($next, $replaced), $dup, $now);
        }
        $dropped = null;
        if (! $requested && ($d = self::willDrop($next, $slot, $now))) {
            $dropped = [...$d, 'status' => 'removed', 'removedReason' => '칸이 꽉 차 자동으로 내려감'];
            $next = self::replace($next, $dropped);
        }
        $entry = [
            'id' => $nextId, 'postId' => $post['id'], 'placement' => $in['placement'], 'board' => $board, 'mode' => $in['mode'],
            'position' => count(self::activeInSlot($next, $slot, $now)) + 1,
            'displayTitle' => trim($in['displayTitle'] ?? ''), 'notifyAuthor' => $in['notifyAuthor'] ?? true,
            'startsAt' => $startsAt, 'endsAt' => $startsAt + (int) round($in['hours'] * self::HOUR),
            'status' => $requested ? 'requested' : ($startsAt > $now ? 'scheduled' : 'live'),
            'createdBy' => $in['actor'], 'createdRole' => $in['role'], 'createdAt' => $now, 'removedReason' => null,
        ];
        $next[] = $entry;
        $next = self::renumber($next, $slot, $now);
        $entry = self::find($next, $nextId);
        return ['ok' => true, 'entry' => $entry, 'dropped' => $dropped, 'replaced' => $replaced, 'entries' => $next];
    }

    /** 신고·블라인드·삭제가 된 글은 지정에서 자동으로 빠진다. postsById: id => post */
    public static function sweepBlocked(array $entries, array $postsById, int $now): array
    {
        $removed = [];
        foreach ($entries as $i => $e) {
            if (! in_array(self::effectiveStatus($e, $now), ['live', 'scheduled', 'requested'], true)) continue;
            $r = self::blockReason($postsById[$e['postId']] ?? null, $e['placement']);
            if (! $r) continue;
            $entries[$i] = $removed[] = [...$e, 'status' => 'removed', 'removedReason' => "{$r}이라 자동 해제"];
        }
        return ['entries' => $entries, 'removed' => $removed];
    }

    /** 사용자 화면이 받는 모양: featured · pinned(지정, 위치 순) + ranked(자동 순위 10개, 지정된 글 제외) */
    public static function popular(array $entries, array $posts, string $placement, ?string $board, int $now, int $limit = 10): array
    {
        $byId = array_column($posts, null, 'id');
        $live = array_filter($entries, fn ($e) => $e['placement'] === $placement && $e['board'] === ($placement === 'main' ? null : $board)
            && self::effectiveStatus($e, $now) === 'live');
        $byMode = function (string $m) use ($live, $byId) {
            $l = array_values(array_filter($live, fn ($e) => $e['mode'] === $m && isset($byId[$e['postId']])));
            usort($l, fn ($a, $b) => $a['position'] <=> $b['position']);
            return array_map(fn ($e) => ['entry' => $e, 'post' => $byId[$e['postId']]], $l);
        };
        $used = array_column($live, 'postId');
        $ranked = array_values(array_filter($posts, fn ($p) => ($placement === 'main' || $p['board'] === $board)
            && ! in_array($p['id'], $used, true) && self::autoEligible($p, $placement, $now)));
        usort($ranked, fn ($a, $b) => self::score($b, $now) <=> self::score($a, $now));
        return ['featured' => $byMode('featured'), 'pinned' => $byMode('pinned'), 'ranked' => array_slice($ranked, 0, $limit)];
    }

    public static function find(array $entries, int $id): ?array
    {
        foreach ($entries as $e) if ($e['id'] === $id) return $e;
        return null;
    }

    private static function replace(array $entries, array $item): array
    {
        return array_map(fn ($e) => $e['id'] === $item['id'] ? $item : $e, $entries);
    }
}
