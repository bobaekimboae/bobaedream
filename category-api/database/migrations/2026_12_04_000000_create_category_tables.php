<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 멀티 차량 카테고리: 편집본(categories · field_definitions · category_fields) → 배포본(category_releases.snapshot).
// 사용자 화면은 배포본만 읽는다. 명세 docs/category-api.md
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('parent_id')->nullable()->constrained('categories')->restrictOnDelete();
            $t->string('code', 60)->unique();          // 주소에 쓰는 영문 이름(예: usedcar, truck-cargo)
            $t->string('name', 40);
            $t->string('kind', 20);                     // primary · query · theme · shortcut · collection
            $t->string('vehicle_type', 30)->nullable(); // 매물 원장(어떤 표에 저장되는지). 없으면 부모 값
            $t->string('status', 10)->default('prep');  // prep(준비) · pilot(시범) · open(공개) · closed(닫기)
            $t->boolean('allow_listing')->default(false); // 매물 등록 허용
            $t->boolean('show_main')->default(false);     // 메인 노출
            $t->boolean('inherit_fields')->default(true); // 부모 필드 배치를 물려받음
            $t->unsignedInteger('sort_order')->default(0);
            $t->json('rule')->nullable();               // query · theme: {"all"|"any":[{field,op,value}]}
            $t->foreignId('target_id')->nullable()->constrained('categories')->nullOnDelete(); // shortcut 이 가리키는 곳
            $t->string('description', 200)->nullable();
            $t->timestamps();
            $t->index(['parent_id', 'sort_order']);
        });

        Schema::create('field_definitions', function (Blueprint $t) {
            $t->id();
            $t->string('key', 40)->unique();           // 검색 색인 · API 에서 쓰는 이름
            $t->string('label', 40);
            $t->string('type', 20);                     // select · multiselect · range · number · text · boolean
            $t->string('unit', 10)->nullable();
            $t->string('parent_key', 40)->nullable();   // 앞 칸에 따라 선택지가 바뀜(예: 세부형식 ← 형식)
            $t->json('options')->nullable();            // [{value,label,parent?}]
            $t->timestamps();
        });

        Schema::create('category_fields', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->constrained('categories')->cascadeOnDelete();
            $t->foreignId('field_id')->constrained('field_definitions')->restrictOnDelete();
            $t->string('usage', 10);                    // filter · register · list · detail
            $t->boolean('required')->default(false);
            $t->boolean('chip')->default(false);        // 상단 필터 알약 칩
            $t->boolean('quick_rail')->default(false);  // 퀵필터 줄(이미지 · 로고 · 알약)
            $t->boolean('hidden')->default(false);      // 물려받은 칸을 이 노드에서 끔
            $t->unsignedInteger('sort_order')->default(0);
            $t->timestamps();
            $t->unique(['category_id', 'field_id', 'usage']);
        });

        Schema::create('category_releases', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('version')->unique();
            $t->longText('snapshot');                   // 그 순간의 노드 · 필드 · 배치 전체(JSON)
            $t->string('note', 200)->nullable();
            $t->string('published_by', 30);
            $t->timestamp('published_at');
        });

        // 지금 사용자에게 나가는 배포본(한 줄). 되돌리기는 이 값만 바꾼다.
        Schema::create('category_release_pointer', function (Blueprint $t) {
            $t->unsignedTinyInteger('id')->primary();
            $t->foreignId('release_id')->constrained('category_releases');
            $t->timestamp('updated_at');
        });

        Schema::create('category_audit_logs', function (Blueprint $t) {
            $t->id();
            $t->string('actor', 30);
            $t->string('action', 30);                   // category.create · field.update · release.publish ...
            $t->string('target', 80);
            $t->json('before')->nullable();
            $t->json('after')->nullable();
            $t->timestamp('created_at');
        });
    }

    public function down(): void
    {
        foreach (['category_audit_logs', 'category_release_pointer', 'category_releases', 'category_fields', 'field_definitions', 'categories'] as $t) Schema::dropIfExists($t);
    }
};
