<?php

namespace BbCategory\Support;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class CategoryServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        RateLimiter::for('category-public', fn (Request $r) => Limit::perMinute(300)->by($r->ip()));
        RateLimiter::for('category-admin', fn (Request $r) => Limit::perMinute(240)->by($r->ip()));
    }
}
