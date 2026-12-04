<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\FlutterwaveService;
use App\Services\PaymentProcessor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class FlutterwaveController extends Controller
{
    public function webhook(Request $request, FlutterwaveService $flutterwave, PaymentProcessor $processor)
    {
        $signature = (string) ($request->header('verif-hash') ?? $request->header('flutterwave-signature') ?? '');
        abort_unless($flutterwave->validWebhook($signature), 401, 'Invalid webhook signature.');
        $event = $request->all();
        $transactionId = data_get($event, 'data.id');
        if (! $transactionId) {
            return response()->json(['received' => true]);
        }
        try {
            $verified = $flutterwave->verify($transactionId);
            $processor->settle($verified, $event);
        } catch (\Throwable $e) {
            Log::error('Flutterwave webhook processing failed', ['exception' => $e::class, 'message' => $e->getMessage()]);

            return response()->json(['message' => 'Webhook processing failed.'], 500);
        }

        return response()->json(['received' => true]);
    }

    public function verifyReturn(Request $request, FlutterwaveService $flutterwave, PaymentProcessor $processor)
    {
        $input = $request->validate(['transactionId' => 'required|string|max:100', 'tx_ref' => 'nullable|string|max:100']);
        try {
            $verified = $flutterwave->verify($input['transactionId']);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['error' => 'Could not verify the payment yet.'], 503);
        }
        $data = data_get($verified, 'data', []);
        if (! empty($input['tx_ref']) && (string) data_get($data, 'tx_ref') !== $input['tx_ref']) {
            return response()->json(['error' => 'Payment reference does not match.'], 422);
        }
        $processor->settle($verified, ['id' => 'return:'.$input['transactionId'], 'event' => 'payment.return']);
        $order = Order::where('tx_ref', (string) data_get($data, 'tx_ref'))->first();

        return response()->json(['verified' => $order?->status === 'paid', 'orderId' => $order?->id, 'orderNumber' => $order?->order_number, 'status' => $order?->status ?? 'not_found']);
    }
}
