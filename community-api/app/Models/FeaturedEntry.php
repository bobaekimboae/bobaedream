<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FeaturedEntry extends Model
{
    protected $table = 'community_featured_entries';
    protected $guarded = ['id'];
    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'notify_author' => 'boolean', 'position' => 'integer'];
    }

    public function post(): BelongsTo { return $this->belongsTo(Post::class, 'post_id')->withTrashed(); }
    public function creator(): BelongsTo { return $this->belongsTo(User::class, 'created_by'); }
}
