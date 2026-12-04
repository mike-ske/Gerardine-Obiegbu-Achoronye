<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class PaystackService
{
    public function initialize(string $reference, float $amount, string $currency, string $email, string $name): string
    {
        $secret = config('services.paystack.secret_key');
        if (! $secret) {
            throw new RuntimeException('Paystack is not configured.', 503);
        }

        $callbackUrl = config('services.paystack.callback_url') ?: rtrim(config('bookstore.frontend_url', config('app.url')), '/').'/payment/paystack/callback';
        $response = Http::withToken($secret)->acceptJson()->timeout(20)->post('https://api.paystack.co/transaction/initialize', [
            'email' => $email,
            'amount' => (int) round($amount * 100),
            'currency' => strtoupper($currency),
            'reference' => $reference,
            'callback_url' => $callbackUrl,
            'metadata' => ['customer_name' => $name, 'order_reference' => $reference],
        ]);
        if (! $response->successful()) {
            $message = strtolower((string) data_get($response->json(), 'message', ''));
            if (str_contains($message, 'currency not supported')) {
                throw new UnsupportedPaymentCurrencyException('Paystack cannot accept '.$currency.' transactions on the active integration. Enable '.$currency.' for that integration or update PAYSTACK_CURRENCY to a supported currency.');
            }
            $response->throw();
        }
        $response = $response->json();

        $url = data_get($response, 'data.authorization_url');
        if (! is_string($url) || ! str_starts_with($url, 'https://')) {
            throw new RuntimeException('Paystack did not return a valid checkout link.');
        }

        return $url;
    }

    /** Return Paystack's verified response in the provider-neutral shape used by settlement. */
    public function verify(string $reference): array
    {
        $secret = config('services.paystack.secret_key');
        if (! $secret) {
            throw new RuntimeException('Paystack is not configured.', 503);
        }

        $response = Http::withToken($secret)->acceptJson()->timeout(20)
            ->get('https://api.paystack.co/transaction/verify/'.rawurlencode($reference))
            ->throw()->json();
        $data = data_get($response, 'data', []);

        return [
            'status' => (bool) data_get($response, 'status'),
            'data' => [
                'id' => data_get($data, 'id'),
                'tx_ref' => data_get($data, 'reference'),
                'status' => data_get($data, 'status') === 'success' ? 'successful' : (string) data_get($data, 'status', 'failed'),
                'amount' => ((float) data_get($data, 'amount', 0)) / 100,
                'currency' => strtoupper((string) data_get($data, 'currency', '')),
                'channel' => data_get($data, 'channel'),
            ],
        ];
    }

    public function validWebhook(string $rawBody, string $signature): bool
    {
        $secret = (string) config('services.paystack.secret_key');
        if ($secret === '' || $signature === '') {
            return false;
        }

        return hash_equals(hash_hmac('sha512', $rawBody, $secret), $signature);
    }
}
