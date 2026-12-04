<?php

namespace BbCategory\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    protected $table = 'category_audit_logs';
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['before' => 'array', 'after' => 'array', 'created_at' => 'datetime'];
}
