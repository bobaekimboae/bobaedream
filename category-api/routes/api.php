<?php

use BbCategory\Http\Controllers\Admin\CategoryController;
use BbCategory\Http\Controllers\Admin\FieldController;
use BbCategory\Http\Controllers\Admin\ReleaseController;
use BbCategory\Http\Controllers\PublicCategoryController;
use BbCategory\Http\Middleware\AdminToken;
use Illuminate\Support\Facades\Route;

// 계약 원본 docs/category-api.md · category-api/openapi.yaml. 관리자 화면 nuxt-admin/app/lib/category/client.ts 와 1:1
Route::get('/health', fn () => ['ok' => true]);

// 사용자 화면(배포본만)
Route::middleware('throttle:category-public')->group(function () {
    Route::get('/categories', [PublicCategoryController::class, 'tree']);
    Route::get('/categories/{code}/schema', [PublicCategoryController::class, 'schema']);
});

// 관리자(편집본 · 배포)
Route::prefix('admin')->middleware([AdminToken::class, 'throttle:category-admin'])->group(function () {
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/reorder', [CategoryController::class, 'reorder']);
    Route::patch('/categories/{category}', [CategoryController::class, 'update'])->whereNumber('category');
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy'])->whereNumber('category');
    Route::get('/categories/{category}/fields', [CategoryController::class, 'fields'])->whereNumber('category');
    Route::put('/categories/{category}/fields', [CategoryController::class, 'replaceFields'])->whereNumber('category');
    Route::get('/preview/{code}/schema', [CategoryController::class, 'preview']);

    Route::get('/fields', [FieldController::class, 'index']);
    Route::post('/fields', [FieldController::class, 'store']);
    Route::patch('/fields/{field}', [FieldController::class, 'update'])->whereNumber('field');
    Route::delete('/fields/{field}', [FieldController::class, 'destroy'])->whereNumber('field');

    Route::get('/validate', [ReleaseController::class, 'validate']);
    Route::get('/diff', [ReleaseController::class, 'diff']);
    Route::get('/releases', [ReleaseController::class, 'index']);
    Route::post('/releases', [ReleaseController::class, 'store']);
    Route::post('/releases/{release}/activate', [ReleaseController::class, 'activate'])->whereNumber('release');
    Route::get('/audit', [ReleaseController::class, 'audit']);
});
