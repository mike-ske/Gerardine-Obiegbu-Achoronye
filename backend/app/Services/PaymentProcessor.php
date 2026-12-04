<?php

namespace App\Services;

use App\Mail\OrderUpdateMail;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PaymentProcessor
{
    public function settle(array $verified, array $event = [], string $provider = 'paystack'): bool
    {
        $data = data_get($verified, 'data', []);
        if (! is_array($data) || empty($data['tx_ref'])) {
            return false;
        }
        $txRef = (string) $data['tx_ref'];
        $transactionId = isset($data['id']) ? (string) $data['id'] : null;
        $status = strtolower((string) ($data['status'] ?? ''));
        $eventId = (string) (data_get($event, 'id') ?? ($transactionId ? "{$transactionId}:{$status}" : Str::uuid()));

        return DB::transaction(function () use ($data, $txRef, $transactionId, $status, $event, $eventId, $provider) {
            $inserted = DB::table('payment_webhooks')->insertOrIgnore([
                'id' => (string) Str::uuid(), 'provider' => $provider, 'provider_event_id' => $provider.':'.$eventId, 'tx_ref' => $txRef,
                'transaction_id' => $transactionId, 'event_type' => (string) (data_get($event, 'event') ?? "charge.{$status}"),
                'payload' => json_encode($event ?: $data, JSON_THROW_ON_ERROR), 'created_at' => now(), 'updated_at' => now(),
            ]);
            if (! $inserted) {
                return true;
            }
            $order = Order::where('tx_ref', $txRef)->lockForUpdate()->first();
            if (! $order) {
                return false;
            }
            $amount = (float) ($data['amount'] ?? 0);
            $currency = strtoupper((string) ($data['currency'] ?? ''));
            $expectedAmount = $order->payment_amount !== null ? (float) $order->payment_amount : (float) $order->total_amount;
            $expectedCurrency = strtoupper((string) ($order->payment_currency ?: $order->currency));
            if (abs($amount - $expectedAmount) > 0.01 || $currency !== $expectedCurrency) {
                return false;
            }
            $successful = $status === 'successful';
            DB::table('payments')->updateOrInsert(['tx_ref' => $txRef], [
                'id' => (string) (DB::table('payments')->where('tx_ref', $txRef)->value('id') ?? Str::uuid()),
                'order_id' => $order->id, 'provider' => $provider, 'transaction_id' => $transactionId,
                'status' => $successful ? 'successful' : ($status ?: 'failed'), 'amount' => $amount, 'currency' => $currency,
                'metadata' => json_encode(['payment_type' => $data['payment_type'] ?? null], JSON_THROW_ON_ERROR),
                'verified_at' => now(), 'created_at' => $order->created_at, 'updated_at' => now(),
            ]);
            if ($successful) {
                if ($order->status !== 'paid') {
                    $order->update(['status' => 'paid', 'paystack_transaction_id' => $provider === 'paystack' ? $transactionId : null, 'flutterwave_transaction_id' => $provider === 'flutterwave' ? $transactionId : null, 'paid_at' => now()]);
                    foreach ($order->items()->with('book')->get() as $item) {
                        if ($item->book && in_array($item->product_format, ['ebook', 'audiobook', 'program'], true)) {
                            DB::table('purchases')->insertOrIgnore(['id' => (string) Str::uuid(), 'order_id' => $order->id, 'customer_id' => $order->customer_id, 'book_id' => $item->book_id, 'access_type' => $item->product_format, 'created_at' => now(), 'updated_at' => now()]);
                        }
                    }
                    $userId = DB::table('customers')->where('id', $order->customer_id)->value('user_id');
                    if ($userId) {
                        DB::table('notifications')->insert(['id' => (string) Str::uuid(), 'user_id' => $userId, 'type' => 'payment', 'title' => 'Payment confirmed', 'data' => json_encode(['orderId' => $order->id, 'orderNumber' => $order->order_number]), 'created_at' => now(), 'updated_at' => now()]);
                        $preferences = DB::table('customer_records')->where('user_id', $userId)->where('module', 'notifications')->where('title', 'Notification preferences')->value('data');
                        $preferences = is_string($preferences) ? json_decode($preferences, true) : $preferences;
                        if (! is_array($preferences) || ($preferences['emailOrderUpdates'] ?? true)) {
                            $order->load('customer');
                            if ($order->customer?->email) {
                                Mail::to($order->customer->email)->queue(new OrderUpdateMail($order, 'Your payment has been verified and your order is confirmed.'));
                            }
                        }
                    }
                }
            } elseif (in_array($status, ['failed', 'cancelled', 'canceled'], true) && $order->status === 'pending') {
                $order->update(['status' => $status === 'failed' ? 'failed' : 'cancelled']);
                $reserved = DB::table('inventory_movements')->where('order_id', $order->id)->where('reason', 'checkout reservation')->get();
                foreach ($reserved as $movement) {
                    DB::table('books')->where('id', $movement->book_id)->increment('inventory_quantity', abs($movement->quantity_change));
                    DB::table('inventory_movements')->insert(['id' => (string) Str::uuid(), 'book_id' => $movement->book_id, 'order_id' => $order->id, 'quantity_change' => abs($movement->quantity_change), 'reason' => 'payment reservation released', 'created_at' => now(), 'updated_at' => now()]);
                }
            }
            DB::table('payment_webhooks')->where('provider_event_id', $provider.':'.$eventId)->update(['processed_at' => now(), 'updated_at' => now()]);

            return true;
        }, 3);
    }
}
