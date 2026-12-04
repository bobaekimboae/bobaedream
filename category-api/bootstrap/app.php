<?php

use BbCategory\Http\Middleware\Cors;
use BbCategory\Http\Middleware\JsonUnicode;
use BbCategory\Support\CategoryError;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

// 오류 모양은 community-api 와 같다: { ok:false, error(한국어 한 줄), code(영문 고정값), fields?, issues? }
$fail = fn (string $error, string $code, int $status, array $extra = []) => response()->json(
    ['ok' => false, 'error' => $error, 'code' => $code] + array_filter($extra, fn ($v) => $v !== null && $v !== []),
    $status, [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
);

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__ . '/../routes/api.php', apiPrefix: 'api')
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(Cors::class);
        $middleware->append(JsonUnicode::class);
    })
    ->withExceptions(function (Exceptions $exceptions) use ($fail): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $r, Throwable $e) => true);
        $exceptions->render(fn (CategoryError $e) => $fail($e->getMessage(), $e->codeName, $e->status, ['fields' => $e->fields, 'issues' => $e->issues]));
        $exceptions->render(fn (ValidationException $e) => $fail('보낸 값이 올바르지 않아요.', 'invalid', 422, ['fields' => array_keys($e->errors())]));
        $exceptions->render(fn (ModelNotFoundException|NotFoundHttpException $e) => $fail('없는 항목이에요.', 'not_found', 404));
        $exceptions->render(fn (TooManyRequestsHttpException $e) => $fail('잠시 뒤에 다시 시도해 주세요.', 'too_many', 429));
    })
    ->create();
