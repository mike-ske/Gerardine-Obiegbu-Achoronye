<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Publisher extends Model
{
    use HasUuids;

    protected $fillable = ['title', 'slug', 'data', 'status'];

    protected function casts(): array
    {
        return ['data' => 'array'];
    }
}
