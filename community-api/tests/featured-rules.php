<?php
// 인기글 지정 규칙 시험. nuxt-admin/tests/featured.test.ts 8가지와 같은 내용(서버 없이). 사용: php tests/featured-rules.php
require __DIR__ . '/../app/Community/Featured/FeaturedRules.php';
use App\Community\Featured\FeaturedRules as R;

$now = 1_800_000_000; $H = R::HOUR; $pass = 0; $fail = 0;
$ok = function (string $name, bool $cond) use (&$pass, &$fail) { if ($cond) $pass++; else { $fail++; echo "실패: $name\n"; } };
$p = fn ($id, $board, $like, $hours, $flags = [], $cmt = 10, $view = 1000) => ['id' => $id, 'board' => $board, 'like' => $like, 'cmt' => $cmt, 'view' => $view, 'createdAt' => $now - $hours * $H, 'flags' => $flags];
$posts = [$p(101, 'free', 120, 3), $p(102, 'free', 80, 5), $p(103, 'blackbox', 60, 6), $p(106, 'import', 40, 10), $p(107, 'free', 30, 12),
    $p(111, 'import', 50, 4, ['report']), $p(113, 'free', 200, 2, ['politics']), $p(114, 'after', 90, 2, ['adult'])];
$byId = array_column($posts, null, 'id');
$base = ['mode' => 'featured', 'hours' => 24, 'actor' => 1, 'role' => 'staff', 'managedBoards' => []];
$des = fn ($entries, $in, $t, $id) => R::designate($entries, $byId[$in['postId']] ?? null, [...$base, ...$in], $t, $id);

$ok('점수는 24시간마다 절반', R::score([...$p(1, 'free', 100, 24), 'cmt' => 0, 'view' => 0], $now) === 150);

$entries = [];
foreach ([102, 103, 106, 107] as $i => $pid) {
    $r = $des($entries, ['postId' => $pid, 'placement' => 'main'], $now + $i, $i + 1);
    $ok("메인 지정 $pid", $r['ok']); $entries = $r['entries'];
    if ($i === 3) $ok('넘치면 가장 오래된 102가 내려감', ($r['dropped']['postId'] ?? 0) === 102);
}
$ok('메인 추천은 3칸', count(R::activeInSlot($entries, ['placement' => 'main', 'board' => null, 'mode' => 'featured'], $now + 10)) === 3);

$ok('신고 중 글 지정 불가', str_contains($des([], ['postId' => 111, 'placement' => 'board', 'board' => 'import'], $now, 1)['error'] ?? '', '신고'));
$ok('성인 글 메인 불가', ! $des([], ['postId' => 114, 'placement' => 'main'], $now, 1)['ok']);
$ok('성인 글 게시판은 가능', $des([], ['postId' => 114, 'placement' => 'board', 'board' => 'after'], $now, 1)['ok']);

$r = $des([], ['role' => 'manager', 'managedBoards' => ['free'], 'postId' => 101, 'placement' => 'main'], $now, 1);
$ok('매니저 메인 = 검토 요청', ($r['entry']['status'] ?? '') === 'requested');
$ok('매니저 다른 게시판 불가', ! $des([], ['role' => 'manager', 'managedBoards' => ['import'], 'postId' => 101, 'placement' => 'board', 'board' => 'free'], $now, 2)['ok']);
$ok('매니저 내 게시판 가능', $des([], ['role' => 'manager', 'managedBoards' => ['free'], 'postId' => 101, 'placement' => 'board', 'board' => 'free'], $now, 2)['ok']);

$a = $des([], ['postId' => 103, 'placement' => 'board', 'board' => 'blackbox'], $now, 1);
$b = $des($a['entries'], ['mode' => 'pinned', 'postId' => 103, 'placement' => 'board', 'board' => 'blackbox'], $now + 1, 2);
$ok('방식 바꾸기 성공', $b['ok']);
$ok('예전 지정은 내려감', R::find($b['entries'], 1)['status'] === 'removed');
$ok('같은 방식 중복 불가', ! $des($b['entries'], ['mode' => 'pinned', 'postId' => 103, 'placement' => 'board', 'board' => 'blackbox'], $now + 2, 3)['ok']);

$e = $des([], ['postId' => 101, 'placement' => 'main', 'startsAt' => $now + $H], $now, 1)['entry'];
$ok('예약', R::effectiveStatus($e, $now) === 'scheduled');
$ok('노출 중', R::effectiveStatus($e, $now + 2 * $H) === 'live');
$ok('기간 끝남', R::effectiveStatus($e, $now + 30 * $H) === 'ended');

$seed = $des([], ['postId' => 101, 'placement' => 'main'], $now, 1)['entries'];
$seed = $des($seed, ['postId' => 106, 'placement' => 'main', 'mode' => 'pinned'], $now, 2)['entries'];
$flagged = $byId; $flagged[101]['flags'] = ['report'];
$ok('신고 들어오면 자동 해제', in_array(101, array_column(R::sweepBlocked($seed, $flagged, $now)['removed'], 'postId'), true));

$res = R::popular($seed, $posts, 'main', null, $now);
$ids = array_column($res['ranked'], 'id');
$ok('자동 순위 정치 제외', ! in_array(113, $ids, true));
$ok('자동 순위 성인 제외', ! in_array(114, $ids, true));
$ok('자동 순위 지정된 글 제외', ! in_array(101, $ids, true));
$ok('게시판 자동 순위엔 정치 포함', R::autoEligible($byId[113], 'board', $now));
$ok('고정 1위 = 106', ($res['pinned'][0]['post']['id'] ?? 0) === 106);

echo "통과 $pass 실패 $fail\n"; exit($fail ? 1 : 0);
