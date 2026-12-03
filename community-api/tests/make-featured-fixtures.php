<?php
// 인기글 지정 시험용 사용자(운영팀 · 매니저 · 일반)와 글을 만들고 JSON 한 줄로 출력한다(로컬 시험 전용).
require __DIR__ . '/../vendor/autoload.php';
$app = require __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Models\Post; use App\Models\User; use Illuminate\Support\Facades\DB;

$mk = function (string $nick, ?string $role) {
    $u = User::create(['nickname' => $nick, 'email' => uniqid() . '@test.local', 'password' => bin2hex(random_bytes(8))]);
    $u->forceFill(['admin_role' => $role])->save();
    return [$u, $u->createToken('smoke')->plainTextToken];
};
[$staff, $ts] = $mk('운영팀', 'staff'); [$mgr, $tm] = $mk('매니저', 'manager'); [$user, $tu] = $mk('회원', null);
DB::table('community_board_managers')->insert(['user_id' => $mgr->id, 'board' => 'dynamic']);
$post = function (string $board, int $likes, int $hours, array $extra = []) use ($user) {
    $p = Post::create(['board' => $board, 'user_id' => $user->id, 'title' => "{$board} 글 {$likes}", 'body' => '본문', 'likes' => $likes, 'comments' => 5, 'views' => 900, ...$extra]);
    $p->created_at = now()->subHours($hours); $p->save();
    return $p->id;
};
$ids = [];
foreach ([90, 80, 70, 60] as $l) $ids['main'][] = $post('dynamic', $l, 2);
$ids['ask'] = $post('ask', 50, 3);
$ids['report'] = $post('dynamic', 55, 1, ['report_pending' => true]);
$ids['adult'] = $post('dynamic', 45, 1, ['adult' => true]);
$ids['politics'] = $post('dynamic', 300, 1, ['politics' => true]);
$ids['old'] = $post('dynamic', 500, 100);
echo json_encode(['staff' => $ts, 'manager' => $tm, 'user' => $tu, 'ids' => $ids]);
