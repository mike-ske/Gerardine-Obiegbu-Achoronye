<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\PaystackService;
use App\Services\PaymentProcessor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PaystackController extends Controller
{
    public function webhook(Request $request, PaystackService $paystack, PaymentProcessor $processor)
    {
        abort_unless($paystack->validWebhook($request->getContent(), (string) $request->header('x-paystack-signature')), 401, 'Invalid Paystack signature.');
        $event = $request->all();
        if (data_get($event, 'event') !== 'charge.success') {
            return response()->json(['received' => true]);
        }
        $reference = (string) data_get($event, 'data.reference', '');
        if ($reference === '') {
            return response()->json(['received' => true]);
        }

        try {
            $verified = $paystack->verify($reference);
            $processor->settle($verified, [
                'id' => hash('sha256', $request->getContent()),
                'event' => (string) data_get($event, 'event'),
            ], 'paystack');
        } catch (\Throwable $e) {
            Log::error('Paystack webhook processing failed', ['exception' => $e::class, 'message' => $e->getMessage()]);

            return response()->json(['message' => 'Webhook processing failed.'], 500);
        }

        return response()->json(['received' => true]);
    }

    public function verifyReturn(Request $request, PaystackService $paystack, PaymentProcessor $processor)
    {
        $input = $request->validate(['reference' => 'required|string|max:100']);
        try {
            $verified = $paystack->verify($input['reference']);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['error' => 'Could not verify the payment yet.'], 503);
        }
        if ((string) data_get($verified, 'data.tx_ref') !== $input['reference']) {
            return response()->json(['error' => 'Payment reference does not match.'], 422);
        }
        $processor->settle($verified, ['id' => 'return:'.$input['reference'], 'event' => 'payment.return'], 'paystack');
        $order = Order::where('tx_ref', $input['reference'])->first();

        return response()->json(['verified' => $order?->status === 'paid', 'orderId' => $order?->id, 'orderNumber' => $order?->order_number, 'status' => $order?->status ?? 'not_found']);
    }
}
