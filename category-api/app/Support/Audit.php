<?php

namespace BbCategory\Support;

use BbCategory\Models\AuditLog;
use Illuminate\Http\Request;

final class Audit
{
    public static function log(Request $r, string $action, string $target, ?array $before = null, ?array $after = null): void
    {
        AuditLog::create(['actor' => $r->attributes->get('actor', '관리자'), 'action' => $action, 'target' => mb_substr($target, 0, 80), 'before' => $before, 'after' => $after, 'created_at' => now()]);
    }
}
