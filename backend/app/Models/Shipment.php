<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Shipment extends Model
{
    use HasUuids;

    protected $fillable = ['order_id', 'carrier', 'service', 'tracking_number', 'tracking_url', 'status', 'shipped_at', 'delivered_at', 'notes'];

    protected function casts(): array
    {
        return ['shipped_at' => 'datetime', 'delivered_at' => 'datetime'];
    }
}
