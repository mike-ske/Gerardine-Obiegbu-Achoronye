<?php

namespace App\Http\Controllers;

use App\Models\StoreRecord;
use App\Services\CheckoutService;
use App\Services\PaymentUnavailableException;
use App\Services\UnsupportedPaymentCurrencyException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class CheckoutController extends Controller
{
    public function options()
    {
        $methods = StoreRecord::where('module', 'shipping_methods')->where('status', 'active')->orderBy('created_at')->get()->map(fn ($row) => ['id' => $row->id, 'title' => $row->title, 'description' => data_get($row->data, 'description', ''), 'rate' => (float) data_get($row->data, 'rate', 0)]);

        return response()->json([
            'methods' => $methods,
            'fallbackRate' => config('bookstore.shipping_flat_usd'),
            'paymentCurrency' => strtoupper((string) config('services.paystack.currency', 'NGN')),
            'usdToNgnRate' => is_numeric(config('bookstore.usd_to_ngn_rate')) ? (float) config('bookstore.usd_to_ngn_rate') : null,
        ]);
    }

    public function create(Request $request, CheckoutService $checkout)
    {
        $input = $request->validate([
            'email' => 'required|email|max:254', 'fullName' => 'required|string|min:2|max:120', 'phone' => 'nullable|string|max:40',
            'items' => 'required|array|min:1|max:10', 'items.*.slug' => 'required|string|max:180', 'items.*.quantity' => 'required|integer|min:1|max:5',
            'shippingMethodId' => 'nullable|uuid', 'shipping' => 'nullable|array', 'shipping.name' => 'required_with:shipping|string|min:2|max:120',
            'shipping.phone' => 'required_with:shipping|string|min:5|max:40', 'shipping.line1' => 'required_with:shipping|string|min:3|max:180',
            'shipping.line2' => 'nullable|string|max:180', 'shipping.city' => 'required_with:shipping|string|min:2|max:120', 'shipping.state' => 'nullable|string|max:120',
            'shipping.postalCode' => 'nullable|string|max:40', 'shipping.country' => 'required_with:shipping|string|min:2|max:120',
        ]);
        try {
            return response()->json($checkout->create($input, $request->user()), 201);
        } catch (PaymentUnavailableException $exception) {
            Log::error('Paystack checkout could not be initialized', ['exception' => $exception::class, 'message' => $exception->getMessage()]);

            $currencyError = $exception->getPrevious() instanceof UnsupportedPaymentCurrencyException;

            return response()->json(['error' => $currencyError ? $exception->getPrevious()->getMessage() : 'Secure payment checkout is temporarily unavailable. Please try again later.'], 503);
        }
    }
}
