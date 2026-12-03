<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 인기글 지정(노션 「커뮤니티 인기글 지정 통합 명세」 42bee9c4b60681a0a438c0be40fb2bae). PostgreSQL 15 기준.
return new class extends Migration
{
    public function up(): void
    {
        // 관리자 역할: staff(운영팀, 모든 자리) · manager(게시판 매니저, 맡은 게시판만 · 메인은 요청)
        Schema::table('users', function (Blueprint $t) {
            $t->string('admin_role', 10)->nullable();
        });
        Schema::create('community_board_managers', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('board', 20);
            $t->primary(['user_id', 'board']);
        });
        // 지정할 수 없는 글을 가리는 표시. 신고 처리 중 · 성인(메인 금지) · 정치(메인 자동 순위 제외)
        Schema::table('community_posts', function (Blueprint $t) {
            $t->boolean('report_pending')->default(false);
            $t->boolean('adult')->default(false);
            $t->boolean('politics')->default(false);
        });

        Schema::create('community_featured_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('post_id')->constrained('community_posts')->cascadeOnDelete();
            $t->string('placement', 5);              // main · board
            $t->string('board', 20)->nullable();     // board 자리면 게시판 코드, main 이면 null
            $t->string('mode', 10);                  // featured(운영자 추천) · pinned(순위 고정)
            $t->unsignedSmallInteger('position')->default(1);
            $t->string('display_title', 60)->default('');
            $t->boolean('notify_author')->default(true);
            $t->timestampTz('starts_at');
            $t->timestampTz('ends_at');
            $t->string('status', 10);                // requested · scheduled · live · ended · removed · rejected
            $t->foreignId('created_by')->constrained('users');
            $t->string('created_role', 10);
            $t->foreignId('reviewed_by')->nullable()->constrained('users');
            $t->string('removed_reason', 80)->nullable();
            $t->timestamps();
            $t->index(['placement', 'board', 'mode', 'status']);
            $t->index(['post_id', 'status']);
        });

        Schema::create('community_featured_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('entry_id')->nullable()->constrained('community_featured_entries')->nullOnDelete();
            $t->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete(); // null = 자동(스케줄러)
            $t->string('action', 20);   // designate · request · approve · reject · update · reorder · remove · auto_drop · auto_remove · end
            $t->string('detail', 200)->default('');
            $t->timestamp('created_at')->useCurrent();
            $t->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('community_featured_logs');
        Schema::dropIfExists('community_featured_entries');
        Schema::table('community_posts', fn (Blueprint $t) => $t->dropColumn(['report_pending', 'adult', 'politics']));
        Schema::dropIfExists('community_board_managers');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('admin_role'));
    }
};
