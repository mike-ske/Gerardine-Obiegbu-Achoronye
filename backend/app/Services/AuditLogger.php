<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AuditLogger
{
    public function record(?User $user, string $action, ?string $type = null, ?string $id = null, array $metadata = []): void
    {
        DB::table('audit_logs')->insert(['id' => (string) Str::uuid(), 'user_id' => $user?->id, 'action' => $action, 'entity_type' => $type, 'entity_id' => $id, 'metadata' => json_encode($metadata), 'ip_address' => request()->ip(), 'created_at' => now(), 'updated_at' => now()]);
    }
}
