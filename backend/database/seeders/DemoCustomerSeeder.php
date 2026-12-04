<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class DemoCustomerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('The demo customer can only be created in a local environment.');
        }

        $email = mb_strtolower((string) env('DEMO_CUSTOMER_EMAIL', 'demo.customer@gerardine.local'));
        $password = (string) env('DEMO_CUSTOMER_PASSWORD', '');
        if ($password === '') {
            throw new RuntimeException('Set DEMO_CUSTOMER_PASSWORD before running this seeder.');
        }

        $user = User::updateOrCreate(['email' => $email], [
            'name' => 'Demo Customer',
            'password' => Hash::make($password),
            'password_reset_required' => false,
        ]);
        $customerRole = Role::firstOrCreate(['name' => 'customer'], ['label' => 'Customer']);
        $user->roles()->sync([$customerRole->id]);

        $customer = Customer::firstOrNew(['email' => $email]);
        if ($customer->user_id && $customer->user_id !== $user->id) {
            throw new RuntimeException('The demo customer email is linked to another user.');
        }
        $customer->user_id = $user->id;
        $customer->full_name = $user->name;
        $customer->save();
    }
}
