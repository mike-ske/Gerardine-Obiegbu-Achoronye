<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'shipping_flat_usd' => env('SHIPPING_FLAT_USD'),
    'usd_to_ngn_rate' => env('USD_TO_NGN_RATE'),
    'download_limit' => env('BOOK_DOWNLOAD_LIMIT', 30),
    'admin_email' => env('ADMIN_EMAIL', 'micahalumona@gmail.com'),
    'admin_password' => env('ADMIN_PASSWORD', env('APP_ENV') === 'local' ? 'BookstoreDemo2026!' : null),
];
