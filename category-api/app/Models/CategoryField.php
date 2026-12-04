<?php

namespace BbCategory\Models;

use Illuminate\Database\Eloquent\Model;

class CategoryField extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['required' => 'boolean', 'chip' => 'boolean', 'quick_rail' => 'boolean', 'hidden' => 'boolean', 'sort_order' => 'integer', 'category_id' => 'integer', 'field_id' => 'integer'];
}
