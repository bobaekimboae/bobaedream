<?php

// Laravel 기본 CORS(모든 주소 허용 *)를 끈다. 허용 주소는 BbCategory\Http\Middleware\Cors 가 config('category.origins')로만 정한다.
return ['paths' => [], 'allowed_methods' => [], 'allowed_origins' => [], 'allowed_origins_patterns' => [], 'allowed_headers' => [], 'exposed_headers' => [], 'max_age' => 0, 'supports_credentials' => false];
