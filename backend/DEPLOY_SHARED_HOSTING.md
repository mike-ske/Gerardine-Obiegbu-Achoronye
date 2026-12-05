# Shared hosting deployment

The Laravel API is configured by `.env`; the same source runs locally with the local `.env` and on the API subdomain with the hosting `.env`.

## Hosting prerequisites

- PHP 8.3 or newer and the extensions required by Laravel 13 (`ctype`, `curl`, `dom`, `fileinfo`, `filter`, `hash`, `mbstring`, `openssl`, `pcre`, `pdo`, `pdo_mysql`, `session`, `tokenizer`, and `xml`). Check `composer.json` if the Laravel version changes.
- HTTPS for `admin.allocationrefundsprogram.com`.
- MySQL database and user `fusionca_gerad`. The database host is commonly `localhost`; use the host shown by the hosting panel. Set the database password in the server's `.env` only.
- Composer 2 over SSH, or a release bundle that already includes `vendor/` built for PHP 8.3+.

## cPanel setup

1. Create or confirm the MySQL database `fusionca_gerad` and database user `fusionca_gerad`; grant that user all privileges on the database. Record the database password and actual host from cPanel.
2. Upload the Laravel project to a directory outside the public web root, for example `/home/<hosting-user>/bookstore-api`. Do not upload `.env` from a developer machine.
3. Point the `admin.allocationrefundsprogram.com` subdomain document root to that project's `public/` directory. Keep `app/`, `vendor/`, `.env`, and `storage/` outside the document root.
4. Copy `.env.example` to `.env` on the server. Set `APP_KEY` with `php artisan key:generate --force` on first deployment. Fill in `DB_PASSWORD`, confirm `DB_HOST`, and set `FRONTEND_URL=https://gerardine-obiegbu-achoronye.vercel.app`. Keep `CORS_ALLOWED_ORIGINS` as the comma-separated list in the example (or add other exact trusted origins if needed).
5. Configure Paystack keys in the server `.env` (use test keys until the test flow is verified), the NGN checkout rate, the storefront callback URL, and the storefront webhook URL ending in `/webhook/paystack`. Register that webhook URL in Paystack.
6. Install dependencies and migrate:

   ```sh
   composer install --no-dev --prefer-dist --optimize-autoloader
   php artisan migrate --force
   php artisan db:seed --force
   php artisan optimize:clear
   php artisan config:cache
   ```

   `DatabaseSeeder` is safe to re-run: it upserts the catalogue editions, integrated learning programs, roles, and permissions. It also installs the included private eBook/audio assets. Run it after migrations if `/api/v1/catalog` returns an empty product list. To create the first administrator, set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` in the server `.env` before seeding. Remove `ADMIN_PASSWORD` from `.env` immediately afterward and clear/rebuild the config cache.
7. Ensure `storage/` and `bootstrap/cache/` are writable by the PHP process. The supplied shared-hosting config uses file cache/sessions, synchronous jobs, and private local storage, so Redis and S3 are not required for the API to boot.
8. Verify `https://admin.allocationrefundsprogram.com/up` and `https://admin.allocationrefundsprogram.com/api/v1/health`. Set the Vercel project's `LARAVEL_API_URL` to `https://admin.allocationrefundsprogram.com` and `NEXT_PUBLIC_SITE_URL` to `https://gerardine-obiegbu-achoronye.vercel.app`; the frontend has the API production fallback and uses `127.0.0.1:8000` locally. Redeploy Vercel after setting its environment variables.

## Values to set on the server

Use `backend/.env.example` as the template. Never commit `.env` or send database/payment secrets in a public issue. `DB_PASSWORD` remains a deployment-time input. The storefront origin is `https://gerardine-obiegbu-achoronye.vercel.app`.

Keep `PAYSTACK_CURRENCY=NGN` and set `USD_TO_NGN_RATE` to the current rate you want to apply. The configured sample rate is a dated reference and does not update itself. Set `PAYSTACK_CALLBACK_URL` and `PAYSTACK_WEBHOOK_URL` to the deployed storefront URLs, because the Next.js storefront handles those routes and forwards webhook events to Laravel.

## CORS and request flow

The storefront sends browser requests to its own `/api/*` routes. Next.js forwards them server-side to `https://admin.allocationrefundsprogram.com/api/v1/*`, so normal sign-in and catalogue requests are same-origin in the browser and do not require browser CORS. Laravel's `config/cors.php` also permits the exact Vercel origin and API origin for direct browser API calls, plus localhost development. The configuration accepts preflight requests and common authorization/content headers. After changing CORS values on the host, run `php artisan optimize:clear` followed by `php artisan config:cache` so Laravel loads the new allowlist.
