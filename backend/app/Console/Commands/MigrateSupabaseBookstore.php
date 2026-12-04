<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class MigrateSupabaseBookstore extends Command
{
    protected $signature = 'bookstore:migrate-supabase {--export= : Write a safe, repeatable JSON export to this file} {--import= : Import a prior JSON export} {--dry-run : Validate and report without writing records} {--copy-storage : Copy private book objects to the configured destination disk}';

    protected $description = 'Export/import bookstore records from Supabase without deleting source data or exporting password hashes.';

    private array $tables = ['profiles', 'customers', 'products', 'orders', 'order_items', 'entitlements', 'payment_events', 'shipments', 'inventory_movements', 'admin_users', 'store_records', 'customer_records'];

    public function handle(): int
    {
        if ($output = $this->option('export')) {
            return $this->export((string) $output);
        }
        if ($input = $this->option('import')) {
            return $this->import((string) $input, (bool) $this->option('dry-run'));
        }
        $this->error('Choose --export=path or --import=path.');

        return self::INVALID;
    }

    private function export(string $path): int
    {
        $url = rtrim((string) env('SUPABASE_URL'), '/');
        $key = (string) env('SUPABASE_SERVICE_ROLE_KEY');
        if (! $url || ! $key) {
            $this->error('Set the migration-only SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.');

            return self::FAILURE;
        }
        $client = Http::withHeaders(['apikey' => $key, 'Authorization' => 'Bearer '.$key, 'Accept' => 'application/json']);
        $payload = ['schema_version' => 1, 'exported_at' => now()->toIso8601String(), 'tables' => [], 'auth_users' => [], 'counts' => [], 'errors' => []];
        foreach ($this->tables as $table) {
            try {
                $payload['tables'][$table] = $this->getAll($client, $url.'/rest/v1/'.$table);
                $payload['counts'][$table] = count($payload['tables'][$table]);
                $this->line($table.': '.$payload['counts'][$table]);
            } catch (Throwable $e) {
                $payload['tables'][$table] = [];
                $payload['errors'][] = ['table' => $table, 'message' => $e->getMessage()];
            }
        }
        try {
            for ($page = 1; $page <= 100; $page++) {
                $users = $client->get($url.'/auth/v1/admin/users', ['page' => $page, 'per_page' => 1000])->throw()->json('users', []);
                foreach ($users as $user) {
                    $payload['auth_users'][] = array_intersect_key($user, array_flip(['id', 'email', 'email_confirmed_at', 'created_at', 'user_metadata', 'app_metadata']));
                }
                if (count($users) < 1000) {
                    break;
                }
            }
            $payload['counts']['auth_users'] = count($payload['auth_users']);
        } catch (Throwable $e) {
            $payload['errors'][] = ['table' => 'auth.users', 'message' => $e->getMessage()];
        }
        $payload['report'] = ['source_data_deleted' => false, 'password_hashes_exported' => false, 'file_objects_exported' => false, 'errors' => $payload['errors']];
        $destination = str_starts_with($path, '/') ? $path : storage_path('app/'.$path);
        if (! is_dir(dirname($destination))) {
            mkdir(dirname($destination), 0700, true);
        }
        file_put_contents($destination, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), LOCK_EX);
        @chmod($destination, 0600);
        $this->info('Export written to '.$destination.' ('.array_sum($payload['counts']).' rows; source data unchanged).');

        return empty($payload['errors']) ? self::SUCCESS : self::FAILURE;
    }

    private function getAll($client, string $url): array
    {
        $rows = [];
        for ($offset = 0; $offset < 1000000; $offset += 1000) {
            $batch = $client->withHeaders(['Range-Unit' => 'items', 'Range' => $offset.'-'.($offset + 999)])->get($url, ['select' => '*'])->throw()->json();
            if (! is_array($batch)) {
                throw new \RuntimeException('The data API returned an invalid table response.');
            }
            $rows = [...$rows, ...$batch];
            if (count($batch) < 1000) {
                break;
            }
        }

        return $rows;
    }

    private function import(string $path, bool $dryRun): int
    {
        $source = str_starts_with($path, '/') ? $path : storage_path('app/'.$path);
        if (! is_file($source)) {
            $this->error('Export file not found: '.$source);

            return self::FAILURE;
        }
        $data = json_decode((string) file_get_contents($source), true, 512, JSON_THROW_ON_ERROR);
        if (($data['schema_version'] ?? null) !== 1) {
            $this->error('Unsupported migration export version.');

            return self::FAILURE;
        }
        $report = ['started_at' => now()->toIso8601String(), 'dry_run' => $dryRun, 'source_exported_at' => $data['exported_at'] ?? null, 'export_counts' => $data['counts'] ?? [], 'imported' => [], 'validated' => [], 'skipped' => [], 'errors' => [], 'relationships' => [], 'storage_files' => ['copied' => 0, 'failed' => 0]];
        if ($dryRun) {
            $this->info('Dry run: '.array_sum($data['counts'] ?? []).' source records are available for import.');
            $this->line('Customer password hashes are not exported; migrated customers will use password reset. The configured demo password will be assigned to imported admins.');
        }
        $users = [];
        foreach ($data['auth_users'] ?? [] as $user) {
            $users[$user['id'] ?? ''] = $user;
        }
        $adminIds = [];
        foreach ($data['tables']['admin_users'] ?? [] as $adminRow) {
            $adminIds[$adminRow['user_id'] ?? ''] = true;
        }
        $adminPassword = (string) config('bookstore.admin_password');
        if ($adminIds && $adminPassword === '') {
            $report['errors'][] = ['table' => 'admin_users', 'message' => 'Set ADMIN_PASSWORD in backend/.env before importing administrator accounts.'];
        }
        if ($dryRun) {
            $this->validateExportRelationships($data, $users, $report);
        }
        $profiles = collect($data['tables']['profiles'] ?? [])->keyBy('user_id');
        $customers = collect($data['tables']['customers'] ?? [])->keyBy('auth_user_id');
        $run = function (string $label, ?array $rows, callable $mapper) use (&$report, $dryRun) {
            $report['imported'][$label] = 0;
            $report['validated'][$label] = 0;
            $report['skipped'][$label] = 0;
            foreach ($rows ?? [] as $row) {
                try {
                    if (! $dryRun) {
                        DB::transaction(fn () => $mapper($row));
                        $report['imported'][$label]++;
                    } else {
                        $report['validated'][$label]++;
                    }
                } catch (Throwable $e) {
                    $report['skipped'][$label]++;
                    $report['errors'][] = ['table' => $label, 'id' => $row['id'] ?? $row['user_id'] ?? null, 'message' => $e->getMessage()];
                }
            }
        };

        $customerRole = DB::table('roles')->where('name', 'customer')->value('id') ?? 1;
        $run('users', array_values($users), function ($u) use ($profiles, $customers, $adminIds, $adminPassword) {
            $id = $u['id'];
            $profile = $profiles->get($id);
            $customer = $customers->get($id);
            $metadata = $u['user_metadata'] ?? [];
            $name = $metadata['full_name'] ?? $metadata['name'] ?? $profile['display_name'] ?? $customer['full_name'] ?? 'Reader';
            $isAdmin = isset($adminIds[$id]);
            if ($isAdmin && $adminPassword === '') {
                throw new \RuntimeException('Set ADMIN_PASSWORD before importing administrator accounts.');
            }
            $row = ['id' => $id, 'name' => $name, 'email' => mb_strtolower($u['email']), 'phone' => $customer['phone'] ?? null, 'email_verified_at' => $u['email_confirmed_at'] ?? null, 'password' => $isAdmin ? Hash::make($adminPassword) : Hash::make(Str::random(64)), 'password_reset_required' => ! $isAdmin, 'created_at' => $u['created_at'] ?? now(), 'updated_at' => now()];
            DB::table('users')->updateOrInsert(['id' => $id], $row);
            if ($roleId = DB::table('roles')->where('name', 'customer')->value('id')) {
                DB::table('role_user')->insertOrIgnore(['user_id' => $id, 'role_id' => $roleId, 'created_at' => now(), 'updated_at' => now()]);
            }
        });
        $run('customers', $data['tables']['customers'] ?? [], function ($r) {
            if (! empty($r['auth_user_id']) && ! DB::table('users')->where('id', $r['auth_user_id'])->exists()) {
                throw new \RuntimeException('Customer user relationship is missing.');
            }
            DB::table('customers')->updateOrInsert(['id' => $r['id']], ['user_id' => $r['auth_user_id'] ?? null, 'email' => mb_strtolower($r['email']), 'full_name' => $r['full_name'], 'phone' => $r['phone'] ?? null, 'created_at' => $r['created_at'] ?? now(), 'updated_at' => $r['updated_at'] ?? now()]);
        });
        $run('books', $data['tables']['products'] ?? [], function ($r) {
            DB::table('books')->updateOrInsert(['id' => $r['id']], ['slug' => $r['slug'], 'title' => $r['title'], 'format' => $r['format'], 'description' => $r['description'] ?? '', 'price' => $r['price'], 'currency' => $r['currency'] ?? 'USD', 'inventory_quantity' => $r['inventory_quantity'], 'ebook_storage_path' => $r['ebook_storage_path'] ?? null, 'audio_storage_path' => $r['audio_storage_path'] ?? null, 'cover_image_url' => $r['cover_image_url'] ?? null, 'is_active' => $r['is_active'] ?? true, 'created_at' => $r['created_at'] ?? now(), 'updated_at' => $r['updated_at'] ?? now()]);
        });
        $run('orders', $data['tables']['orders'] ?? [], function ($r) {
            if (! DB::table('customers')->where('id', $r['customer_id'])->exists()) {
                throw new \RuntimeException('Order customer relationship is missing.');
            }
            $columns = ['order_number', 'tx_ref', 'customer_id', 'status', 'currency', 'subtotal', 'shipping_amount', 'total_amount', 'shipping_name', 'shipping_phone', 'shipping_address_line1', 'shipping_address_line2', 'shipping_city', 'shipping_state', 'shipping_postal_code', 'shipping_country', 'shipping_status', 'tracking_number', 'tracking_url', 'flutterwave_transaction_id', 'paid_at', 'created_at', 'updated_at'];
            DB::table('orders')->updateOrInsert(['id' => $r['id']], array_intersect_key($r, array_flip($columns)));
            if (! empty($r['tx_ref'])) {
                DB::table('payments')->updateOrInsert(['tx_ref' => $r['tx_ref']], ['order_id' => $r['id'], 'provider' => 'flutterwave', 'transaction_id' => $r['flutterwave_transaction_id'] ?? null, 'status' => $r['status'], 'amount' => $r['total_amount'], 'currency' => $r['currency'] ?? 'USD', 'metadata' => json_encode(['legacy_order' => true]), 'verified_at' => $r['paid_at'] ?? null, 'created_at' => $r['created_at'] ?? now(), 'updated_at' => $r['updated_at'] ?? now()]);
            }
        });
        $run('order_items', $data['tables']['order_items'] ?? [], function ($r) {
            $columns = ['order_id', 'product_title', 'product_format', 'unit_price', 'quantity', 'line_total'];
            if (! DB::table('orders')->where('id', $r['order_id'])->exists()) {
                throw new \RuntimeException('Order item order relationship is missing.');
            }
            $payload = ['book_id' => DB::table('books')->where('id', $r['product_id'])->value('id'), ...array_intersect_key($r, array_flip($columns))];
            DB::table('order_items')->updateOrInsert(['id' => $r['id']], $payload);
        });
        $run('purchases', $data['tables']['entitlements'] ?? [], function ($r) {
            if (! DB::table('orders')->where('id', $r['order_id'])->exists() || ! DB::table('customers')->where('id', $r['customer_id'])->exists() || ! DB::table('books')->where('id', $r['product_id'])->exists()) {
                throw new \RuntimeException('Purchase relationship is missing.');
            }
            DB::table('purchases')->updateOrInsert(['id' => $r['id']], ['order_id' => $r['order_id'], 'customer_id' => $r['customer_id'], 'book_id' => $r['product_id'], 'access_type' => $r['access_type'], 'created_at' => $r['created_at'] ?? now(), 'updated_at' => now()]);
        });
        $run('shipments', $data['tables']['shipments'] ?? [], function ($r) {
            $columns = ['order_id', 'carrier', 'service', 'tracking_number', 'tracking_url', 'status', 'shipped_at', 'delivered_at', 'notes', 'created_at', 'updated_at'];
            DB::table('shipments')->updateOrInsert(['id' => $r['id']], array_intersect_key($r, array_flip($columns)));
        });
        $run('inventory_movements', $data['tables']['inventory_movements'] ?? [], function ($r) {
            $columns = ['book_id', 'order_id', 'quantity_change', 'reason', 'created_at', 'updated_at'];
            $payload = array_intersect_key($r, array_flip($columns));
            $payload['book_id'] = $r['product_id'];
            DB::table('inventory_movements')->updateOrInsert(['id' => $r['id']], $payload);
        });
        $run('store_records', $data['tables']['store_records'] ?? [], function ($r) {
            $columns = ['module', 'title', 'status', 'data', 'created_at', 'updated_at'];
            DB::table('store_records')->updateOrInsert(['id' => $r['id']], array_intersect_key($r, array_flip($columns)));
        });
        foreach (['categories' => 'categories', 'authors' => 'authors', 'publishers' => 'publishers'] as $module => $table) {
            foreach ($data['tables']['store_records'] ?? [] as $record) {
                if (($record['module'] ?? null) === $module) {
                    try {
                        if (! $dryRun) {
                            $slug = Str::slug($record['title']).'-'.substr((string) $record['id'], 0, 8);
                            DB::table($table)->updateOrInsert(['id' => $record['id']], ['title' => $record['title'], 'slug' => $slug, 'data' => $record['data'] ?? '{}', 'status' => $record['status'] ?? 'active', 'created_at' => $record['created_at'] ?? now(), 'updated_at' => $record['updated_at'] ?? now()]);
                        } $report['imported'][$table] = ($report['imported'][$table] ?? 0) + 1;
                    } catch (Throwable $e) {
                        $report['skipped'][$table] = ($report['skipped'][$table] ?? 0) + 1;
                        $report['errors'][] = ['table' => $table, 'id' => $record['id'] ?? null, 'message' => $e->getMessage()];
                    }
                }
            }
        }
        $run('customer_records', $data['tables']['customer_records'] ?? [], function ($r) {
            if (! DB::table('users')->where('id', $r['user_id'])->exists()) {
                throw new \RuntimeException('Customer record user relationship is missing.');
            } $columns = ['user_id', 'module', 'title', 'data', 'created_at', 'updated_at'];
            DB::table('customer_records')->updateOrInsert(['id' => $r['id']], array_intersect_key($r, array_flip($columns)));
        });
        $run('payment_webhooks', $data['tables']['payment_events'] ?? [], function ($r) {
            $eventId = $r['provider_event_id'] ?? null;
            $row = ['id' => $r['id'], 'provider' => $r['provider'] ?? 'flutterwave', 'provider_event_id' => $eventId, 'tx_ref' => $r['tx_ref'], 'transaction_id' => $r['transaction_id'] ?? null, 'event_type' => $r['event_type'], 'payload' => is_string($r['payload'] ?? null) ? $r['payload'] : json_encode($r['payload'] ?? []), 'processed_at' => $r['processed_at'] ?? null, 'created_at' => $r['created_at'] ?? now(), 'updated_at' => now()];
            DB::table('payment_webhooks')->updateOrInsert($eventId ? ['provider_event_id' => $eventId] : ['id' => $r['id']], $row);
        });
        $run('admin_roles', $data['tables']['admin_users'] ?? [], function ($r) {
            $role = DB::table('roles')->where('name', in_array($r['role'] ?? 'admin', ['admin', 'manager'], true) ? $r['role'] : 'admin')->value('id');
            if (! $role || ! DB::table('users')->where('id', $r['user_id'])->exists()) {
                throw new \RuntimeException('Admin user or role relationship is missing.');
            } DB::table('role_user')->insertOrIgnore(['user_id' => $r['user_id'], 'role_id' => $role, 'created_at' => now(), 'updated_at' => now()]);
        });

        $report['relationships'] = ['customers_with_users' => DB::table('customers')->whereNotNull('user_id')->count(), 'orders_with_customers' => DB::table('orders')->whereIn('customer_id', DB::table('customers')->select('id'))->count(), 'order_items_with_orders' => DB::table('order_items')->whereIn('order_id', DB::table('orders')->select('id'))->count(), 'purchases_with_orders' => DB::table('purchases')->whereIn('order_id', DB::table('orders')->select('id'))->count()];
        if (! $dryRun && $this->option('copy-storage')) {
            $this->copyStorage($data, $report);
        }
        $report['source_errors'] = $data['errors'] ?? [];
        $report['completed_at'] = now()->toIso8601String();
        $reportPath = storage_path('app/migration-reports/bookstore-import-'.now()->format('Ymd-His').'.json');
        if (! is_dir(dirname($reportPath))) {
            mkdir(dirname($reportPath), 0700, true);
        } file_put_contents($reportPath, json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), LOCK_EX);
        @chmod($reportPath, 0600);
        $this->info('Import report: '.$reportPath);
        $this->line('Skipped rows: '.array_sum($report['skipped']));

        return empty($report['errors']) && empty($report['source_errors']) ? self::SUCCESS : self::FAILURE;
    }

    private function validateExportRelationships(array $data, array $users, array &$report): void
    {
        $ids = static fn (string $table, string $column = 'id') => array_fill_keys(array_values(array_filter(array_map(fn ($row) => $row[$column] ?? null, $data['tables'][$table] ?? []))), true);
        $userIds = array_fill_keys(array_filter(array_keys($users)), true);
        $customerIds = $ids('customers');
        $bookIds = $ids('products');
        $orderIds = $ids('orders');
        $checks = [
            'customer_auth_users' => array_filter($data['tables']['customers'] ?? [], fn ($r) => ! empty($r['auth_user_id']) && ! isset($userIds[$r['auth_user_id']])),
            'order_customers' => array_filter($data['tables']['orders'] ?? [], fn ($r) => ! isset($customerIds[$r['customer_id'] ?? ''])),
            'order_item_orders' => array_filter($data['tables']['order_items'] ?? [], fn ($r) => ! isset($orderIds[$r['order_id'] ?? ''])),
            'order_item_products' => array_filter($data['tables']['order_items'] ?? [], fn ($r) => ! isset($bookIds[$r['product_id'] ?? ''])),
            'entitlement_orders' => array_filter($data['tables']['entitlements'] ?? [], fn ($r) => ! isset($orderIds[$r['order_id'] ?? ''])),
            'entitlement_customers' => array_filter($data['tables']['entitlements'] ?? [], fn ($r) => ! isset($customerIds[$r['customer_id'] ?? ''])),
            'entitlement_products' => array_filter($data['tables']['entitlements'] ?? [], fn ($r) => ! isset($bookIds[$r['product_id'] ?? ''])),
            'shipment_orders' => array_filter($data['tables']['shipments'] ?? [], fn ($r) => ! isset($orderIds[$r['order_id'] ?? ''])),
            'customer_record_users' => array_filter($data['tables']['customer_records'] ?? [], fn ($r) => ! isset($userIds[$r['user_id'] ?? ''])),
            'admin_user_users' => array_filter($data['tables']['admin_users'] ?? [], fn ($r) => ! isset($userIds[$r['user_id'] ?? ''])),
        ];
        foreach ($checks as $name => $failures) {
            $report['relationships'][$name] = ['valid' => count($failures) === 0, 'invalid_rows' => count($failures)];
            if ($failures) {
                $report['errors'][] = ['table' => $name, 'message' => count($failures).' source rows reference missing records.'];
            }
        }
    }

    private function copyStorage(array $data, array &$report): void
    {
        $base = rtrim((string) env('SUPABASE_URL'), '/');
        $key = (string) env('SUPABASE_SERVICE_ROLE_KEY');
        if (! $base || ! $key) {
            $report['errors'][] = ['table' => 'storage.objects', 'message' => 'Supabase migration credentials are missing.'];

            return;
        }
        foreach ($data['tables']['products'] ?? [] as $book) {
            foreach (['ebook_storage_path', 'audio_storage_path'] as $column) {
                $path = $book[$column] ?? null;
                if (! $path) {
                    continue;
                }
                $temp = tempnam(sys_get_temp_dir(), 'bookstore-move-');
                try {
                    $encoded = implode('/', array_map('rawurlencode', explode('/', ltrim($path, '/'))));
                    Http::withHeaders(['apikey' => $key, 'Authorization' => 'Bearer '.$key])->withOptions(['sink' => $temp])->timeout(300)->get($base.'/storage/v1/object/authenticated/book-files/'.$encoded)->throw();
                    $stream = fopen($temp, 'rb');
                    if (! $stream || ! Storage::disk('private')->put($path,$stream)) {
                        throw new \RuntimeException('Destination storage rejected this file.');
                    }
                    if (is_resource($stream)) {
                        fclose($stream);
                    } $report['storage_files']['copied']++;
                } catch (Throwable $e) {
                    $report['storage_files']['failed']++;
                    $report['errors'][] = ['table' => 'storage.objects', 'id' => $book['id'] ?? null, 'path' => $path, 'message' => $e->getMessage()];
                } finally {
                    @unlink($temp);
                }
            }
        }
    }
}
