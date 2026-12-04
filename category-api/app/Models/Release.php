<?php

namespace BbCategory\Models;

use Illuminate\Database\Eloquent\Model;

class Release extends Model
{
    protected $table = 'category_releases';
    public $timestamps = false;
    protected $guarded = ['id'];
    protected $casts = ['published_at' => 'datetime', 'version' => 'integer'];
}
