<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class StoreRecord extends Model
{
    use HasUuids;

    protected $fillable = ['module', 'title', 'status', 'data'];

    protected function casts(): array
    {
        return ['data' => 'array'];
    }
}
