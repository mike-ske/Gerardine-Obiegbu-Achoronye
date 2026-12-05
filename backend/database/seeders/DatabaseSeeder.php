<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $permissions = ['catalog.manage', 'orders.manage', 'customers.view', 'reports.view', 'settings.manage', 'shipping.manage'];
        foreach (['customer' => 'Customer', 'manager' => 'Store manager', 'admin' => 'Administrator'] as $name => $label) {
            Role::firstOrCreate(['name' => $name], ['label' => $label]);
        }
        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission], ['label' => ucwords(str_replace('.', ' ', $permission))]);
        }
        Role::where('name', 'admin')->first()?->permissions()->sync(Permission::pluck('id')->all());
        Role::where('name', 'manager')->first()?->permissions()->sync(Permission::whereIn('name', ['catalog.manage', 'orders.manage', 'customers.view', 'reports.view', 'shipping.manage'])->pluck('id')->all());

        $email = mb_strtolower((string) config('bookstore.admin_email', ''));
        $password = (string) config('bookstore.admin_password');
        if ($email !== '' && $password !== '') {
            $admin = User::firstOrCreate(['email' => $email], ['name' => 'Gerardine Bookstore Admin', 'password' => Hash::make($password), 'email_verified_at' => now()]);
            $admin->roles()->syncWithoutDetaching([Role::where('name', 'admin')->value('id')]);
            Customer::firstOrCreate(['email' => $email], ['user_id' => $admin->id, 'full_name' => $admin->name]);
        }

        $this->call(IntegratedLearningProgramSeeder::class);
        $this->call(PrintBooksSeeder::class);
        // Digital editions are part of the live catalogue too; keep local and
        // production databases in sync and install their private assets on seed.
        $this->call(DigitalBooksSeeder::class);
    }
}
