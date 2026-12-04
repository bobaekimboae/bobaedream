<?php

namespace BbCategory\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

class FieldDefinition extends Model
{
    protected $guarded = ['id'];

    /** 선택지가 없는 칸(범위 · 숫자)도 응답은 항상 배열([])로 준다(화면 · 목업과 같은 모양) */
    protected function options(): Attribute
    {
        return Attribute::make(
            get: fn ($v) => $v ? json_decode($v, true) : [],
            set: fn ($v) => $v ? json_encode(array_values($v), JSON_UNESCAPED_UNICODE) : null,
        );
    }
}
