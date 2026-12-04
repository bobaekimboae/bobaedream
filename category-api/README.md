# category-api — 보배드림 멀티 차량 카테고리 (Laravel 12 · PHP 8.4)

관리자가 카테고리 트리 · 필드 사전 · 필드 배치를 편집하고 배포하면, 사용자 화면이 배포본을 읽는다. 명세: `../docs/category-api.md`.

```bash
composer install                    # 시안 저장소에서는 vendor 가 ../community-api/vendor 링크(같은 Laravel 12 잠금)
export DB_CONNECTION=sqlite DB_DATABASE=$PWD/database/dev.sqlite APP_KEY=base64:... CATEGORY_ADMIN_TOKEN=...(서버 환경변수로만)
php artisan migrate && php artisan db:seed --class='BbCategory\Database\Seeders\DatabaseSeeder'
php -S 127.0.0.1:8790 -t public
bash tests/smoke.sh                 # 62개 시험
```

- 네임스페이스는 `BbCategory\`(같은 저장소의 community-api `App\` 와 섞이지 않게).
- 초기값 `database/data/seed.json` = 관리자 화면 브라우저 목업과 같은 파일.
- 엔진 `app/Support/Engine.php` 와 `nuxt-admin/app/lib/category/engine.ts` 는 1:1(비교 시험 있음). 한쪽을 바꾸면 둘 다 바꾼다.
