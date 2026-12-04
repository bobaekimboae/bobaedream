<?php

// 정식 설치(composer install)에서는 composer.json 의 BbCategory 자동 불러오기가 그대로 쓰인다.
// 시안 저장소에서는 community-api 와 같은 Laravel 12 의존성을 빌려 쓰므로(vendor 링크) 여기서 이 앱의 폴더를 직접 등록한다.
$loader = require __DIR__ . '/../vendor/autoload.php';
$loader->addPsr4('BbCategory\\Database\\Seeders\\', __DIR__ . '/../database/seeders/', true);
$loader->addPsr4('BbCategory\\', __DIR__ . '/../app/', true);

return $loader;
