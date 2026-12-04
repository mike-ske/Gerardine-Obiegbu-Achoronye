<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->char('payment_currency', 3)->nullable()->after('total_amount');
            $table->decimal('payment_amount', 12, 2)->nullable()->after('payment_currency');
            $table->decimal('exchange_rate', 12, 6)->nullable()->after('payment_amount');
        });

        DB::table('orders')->whereNull('payment_currency')->update([
            'payment_currency' => DB::raw('currency'),
            'payment_amount' => DB::raw('total_amount'),
        ]);
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['payment_currency', 'payment_amount', 'exchange_rate']);
        });
    }
};
