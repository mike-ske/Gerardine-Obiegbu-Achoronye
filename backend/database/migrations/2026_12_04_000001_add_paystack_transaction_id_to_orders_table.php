<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('orders', 'paystack_transaction_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('paystack_transaction_id')->nullable()->unique();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('orders', 'paystack_transaction_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropUnique(['paystack_transaction_id']);
                $table->dropColumn('paystack_transaction_id');
            });
        }
    }
};
