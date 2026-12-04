<?php

$origins = array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) env(
        'CORS_ALLOWED_ORIGINS',
        'https://gerardine-obiegbu-achoronye.vercel.app,https://admin.allocationrefundsprogram.com,http://localhost:3000,http://127.0.0.1:3000',
    )),
));

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values($origins),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => ['Authorization', 'Content-Type', 'X-Request-Id'],
    'max_age' => 600,
    // Browser auth uses the storefront's same-origin proxy and an HttpOnly cookie.
    'supports_credentials' => false,
];
