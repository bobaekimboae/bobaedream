<?php

namespace BbCategory\Models;

use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['rule' => 'array', 'allow_listing' => 'boolean', 'show_main' => 'boolean', 'inherit_fields' => 'boolean', 'sort_order' => 'integer', 'parent_id' => 'integer', 'target_id' => 'integer'];
}
