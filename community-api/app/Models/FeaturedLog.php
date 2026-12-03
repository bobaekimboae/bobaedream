<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FeaturedLog extends Model
{
    public const UPDATED_AT = null;
    protected $table = 'community_featured_logs';
    protected $guarded = ['id'];
}
