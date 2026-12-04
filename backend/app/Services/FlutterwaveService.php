<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class FlutterwaveService
{
    public function initialize(string $reference, float $amount, string $currency, string $email, string $name): string
    {
        $secret = config('services.flutterwave.secret_key');
        if (! $secret) {
            throw new RuntimeException('Flutterwave is not configured.', 503);
        }
        $response = Http::withToken($secret)->acceptJson()->timeout(20)->post('https://api.flutterwave.com/v3/payments', [
            'tx_ref' => $reference, 'amount' => number_format($amount, 2, '.', ''), 'currency' => $currency,
            'redirect_url' => rtrim(config('bookstore.frontend_url', config('app.url')), '/').'/payment/return',
            'customer' => ['email' => $email, 'name' => $name],
            'customizations' => ['title' => config('app.name', 'Gerardine Bookstore'), 'description' => 'Bookstore order payment'],
        ])->throw()->json();
        $url = data_get($response, 'data.link');
        if (! is_string($url) || ! str_starts_with($url, 'https://')) {
            throw new RuntimeException('Flutterwave did not return a valid checkout link.');
        }

        return $url;
    }

    public function verify(string|int $transactionId): array
    {
        $secret = config('services.flutterwave.secret_key');
        if (! $secret) {
            throw new RuntimeException('Flutterwave is not configured.', 503);
        }

        return Http::withToken($secret)->acceptJson()->timeout(20)->get('https://api.flutterwave.com/v3/transactions/'.rawurlencode((string) $transactionId).'/verify')->throw()->json();
    }

    public function validWebhook(string $provided): bool
    {
        $secret = (string) config('services.flutterwave.webhook_secret');

        return $secret !== '' && hash_equals($secret, $provided);
    }
}
