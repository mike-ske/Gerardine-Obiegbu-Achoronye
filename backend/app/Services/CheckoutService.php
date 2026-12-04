<?php

namespace App\Services;

use App\Models\Book;
use App\Models\Customer;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\StoreRecord;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public function __construct(private readonly PaystackService $payments) {}

    public function create(array $input, ?User $user): array
    {
        $slugs = collect($input['items'])->pluck('slug')->all();
        if (count($slugs) !== count(array_unique($slugs))) {
            throw ValidationException::withMessages(['items' => 'Remove duplicate cart lines before checkout.']);
        }
        if ($user && mb_strtolower($user->email) !== mb_strtolower($input['email'])) {
            throw ValidationException::withMessages(['email' => 'Use the email associated with your account.']);
        }
        $lines = DB::transaction(function () use ($input, $user, $slugs) {
            $books = Book::whereIn('slug', $slugs)->where('is_active', true)->lockForUpdate()->get()->keyBy('slug');
            if ($books->count() !== count($slugs)) {
                throw ValidationException::withMessages(['items' => 'One or more books are unavailable.']);
            }
            if (! $user && $books->contains(fn (Book $book): bool => $book->format === 'program')) {
                throw ValidationException::withMessages(['items' => 'Sign in or create an account before enrolling in a learning program.']);
            }
            $subtotal = 0.0;
            $physical = false;
            $rows = [];
            $currency = null;
            foreach ($input['items'] as $item) {
                $book = $books->get($item['slug']);
                $currency ??= strtoupper($book->currency);
                if (strtoupper($book->currency) !== $currency) {
                    throw ValidationException::withMessages(['items' => 'Use one currency per order. Remove items priced in another currency before checkout.']);
                }
                $isPhysical = in_array($book->format, ['paperback', 'hardcover'], true);
                if ($isPhysical && $currency !== 'USD') {
                    throw ValidationException::withMessages(['items' => 'Printed book shipping is currently available in USD checkout only.']);
                }
                if ($isPhysical && ($book->inventory_quantity === null || $book->inventory_quantity < $item['quantity'])) {
                    throw ValidationException::withMessages(['items' => 'There is not enough stock for '.$book->title.'.']);
                }
                $physical = $physical || $isPhysical;
                $lineTotal = (float) $book->price * $item['quantity'];
                $subtotal += $lineTotal;
                $rows[] = ['book' => $book, 'quantity' => $item['quantity'], 'unit_price' => (float) $book->price, 'line_total' => $lineTotal];
            }
            $shipping = $this->shippingAmount($physical, $input['shippingMethodId'] ?? null);

            return compact('rows', 'subtotal', 'physical', 'shipping', 'currency');
        }, 3);

        $total = round($lines['subtotal'] + $lines['shipping'], 2);
        $paymentCurrency = strtoupper((string) config('services.paystack.currency', 'NGN'));
        $exchangeRate = null;
        if ($lines['currency'] === 'USD' && $paymentCurrency === 'NGN') {
            $configuredRate = config('bookstore.usd_to_ngn_rate');
            if (! is_numeric($configuredRate) || (float) $configuredRate <= 0) {
                throw ValidationException::withMessages(['payment' => 'USD to NGN conversion is not configured. Set USD_TO_NGN_RATE before accepting payments.']);
            }
            $exchangeRate = (float) $configuredRate;
        } elseif ($lines['currency'] !== $paymentCurrency) {
            throw ValidationException::withMessages(['payment' => 'The configured Paystack currency does not match the product currency.']);
        }
        $paymentAmount = $exchangeRate === null ? $total : round($total * $exchangeRate, 2);
        $reference = 'GB-'.now()->format('YmdHis').'-'.Str::upper(Str::random(8));
        $order = DB::transaction(function () use ($input, $user, $lines, $total, $paymentCurrency, $paymentAmount, $exchangeRate, $reference) {
            $customer = Customer::where('email', mb_strtolower($input['email']))->lockForUpdate()->first();
            if ($customer && $user && $customer->user_id && $customer->user_id !== $user->id) {
                throw ValidationException::withMessages(['email' => 'That email is linked to another account. Sign in to continue.']);
            }
            $customer ??= new Customer(['email' => mb_strtolower($input['email'])]);
            if ($user) {
                $customer->user_id = $user->id;
            }
            $customer->full_name = $input['fullName'];
            if (! empty($input['phone'])) {
                $customer->phone = $input['phone'];
            }
            $customer->save();
            $order = Order::create([
                'order_number' => 'GB-'.Str::upper(Str::random(10)), 'tx_ref' => $reference, 'customer_id' => $customer->id, 'status' => 'pending',
                'currency' => $lines['currency'], 'subtotal' => $lines['subtotal'], 'shipping_amount' => $lines['shipping'], 'total_amount' => $total,
                'payment_currency' => $paymentCurrency, 'payment_amount' => $paymentAmount, 'exchange_rate' => $exchangeRate,
                'shipping_name' => $input['shipping']['name'] ?? null, 'shipping_phone' => $input['shipping']['phone'] ?? null,
                'shipping_address_line1' => $input['shipping']['line1'] ?? null, 'shipping_address_line2' => $input['shipping']['line2'] ?? null,
                'shipping_city' => $input['shipping']['city'] ?? null, 'shipping_state' => $input['shipping']['state'] ?? null,
                'shipping_postal_code' => $input['shipping']['postalCode'] ?? null, 'shipping_country' => $input['shipping']['country'] ?? null,
                'shipping_status' => $lines['physical'] ? 'unfulfilled' : 'not_required',
            ]);
            foreach ($lines['rows'] as $line) {
                $book = Book::whereKey($line['book']->id)->lockForUpdate()->firstOrFail();
                if (in_array($book->format, ['paperback', 'hardcover'], true)) {
                    if ($book->inventory_quantity < $line['quantity']) {
                        throw ValidationException::withMessages(['items' => 'Stock changed while the order was being placed.']);
                    }
                    $book->decrement('inventory_quantity', $line['quantity']);
                    InventoryMovement::create(['book_id' => $book->id, 'order_id' => $order->id, 'quantity_change' => -$line['quantity'], 'reason' => 'checkout reservation']);
                }
                OrderItem::create(['order_id' => $order->id, 'book_id' => $book->id, 'product_title' => $book->title, 'product_format' => $book->format, 'unit_price' => $line['unit_price'], 'quantity' => $line['quantity'], 'line_total' => $line['line_total']]);
            }

            return $order;
        }, 3);

        // Persist the order before asking Paystack to create a checkout session.
        // Paystack can notify us as soon as the customer pays, so the tx_ref
        // must already resolve to an order when the webhook arrives.
        try {
            $checkoutUrl = $this->payments->initialize($reference, $paymentAmount, $paymentCurrency, $input['email'], $input['fullName']);
        } catch (\Throwable $exception) {
            DB::transaction(function () use ($order) {
                $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->first();
                if (! $lockedOrder || $lockedOrder->status !== 'pending') {
                    return;
                }
                $lockedOrder->update(['status' => 'failed']);
                $reserved = InventoryMovement::where('order_id', $lockedOrder->id)->where('reason', 'checkout reservation')->get();
                foreach ($reserved as $movement) {
                    Book::whereKey($movement->book_id)->increment('inventory_quantity', abs($movement->quantity_change));
                    InventoryMovement::create(['book_id' => $movement->book_id, 'order_id' => $lockedOrder->id, 'quantity_change' => abs($movement->quantity_change), 'reason' => 'payment reservation released']);
                }
            }, 3);
            throw new PaymentUnavailableException('Payment checkout could not be initialized.', 0, $exception);
        }

        return ['checkoutUrl' => $checkoutUrl, 'orderNumber' => $order->order_number];
    }

    private function shippingAmount(bool $physical, ?string $methodId): float
    {
        if (! $physical) {
            return 0.0;
        }
        $methods = StoreRecord::where('module', 'shipping_methods')->where('status', 'active')->get();
        if ($methods->isNotEmpty()) {
            $selected = $methodId ? $methods->firstWhere('id', $methodId) : $methods->first();
            if (! $selected || ! is_numeric(data_get($selected->data, 'rate')) || (float) data_get($selected->data, 'rate') < 0) {
                throw ValidationException::withMessages(['shippingMethodId' => 'Choose an available delivery method.']);
            }

            return (float) data_get($selected->data, 'rate');
        }
        $fallback = config('bookstore.shipping_flat_usd');
        if (! is_numeric($fallback) || (float) $fallback < 0) {
            throw ValidationException::withMessages(['shipping' => 'Shipping options are not configured yet.']);
        }

        return (float) $fallback;
    }
}
