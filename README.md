# Gerardine Bookstore

Next.js storefront and customer/admin dashboards backed by a Laravel API, MySQL, Redis, private object storage, Sanctum authentication, and Paystack hosted checkout.

## Repository layout

- `src/` — Next.js application. `/api/*` is a same-origin backend-for-frontend proxy; the Laravel bearer token is held in an HttpOnly cookie.
- `backend/` — Laravel API, database migrations, queue workers, mail, private storage, and Supabase migration command.
- `supabase/` — original source migrations retained for reference. The migration process never deletes source records.

The current migration intentionally excludes real coupon redemption, review moderation, and staff invitation workflows. No payment is considered complete until Paystack verification succeeds. Digital purchase access is created only after settlement.

## Local development

Requirements: Node.js 20+, PHP 8.3+, Composer 2+, MySQL 8+, and Redis 7+ for production-like cache and queue behavior. SQLite is supported for backend tests.

```sh
npm install
cp .env.example .env.local
```

Set `LARAVEL_API_URL` in `.env.local` to the API address, then configure `backend/.env` from `backend/.env.example`. Set the database, Redis, mail, Paystack test keys, and private S3-compatible storage values. From `backend/`:

```sh
composer install
php artisan key:generate
php artisan migrate --seed
```

From the repository root, start both the Laravel API and Next.js storefront together:

```sh
npm run dev
```

The local storefront can still show the included editions if the API is offline, but checkout, customer accounts, and admin actions need the API running. If you prefer separate terminals, use `php artisan serve` from `backend/` and `npm run dev:next` from the repository root.

For queued mail and background work, run `php artisan queue:work` from `backend/`. The frontend uses `http://127.0.0.1:8000` by default, set in `.env.example`.

## Supabase data migration

See [backend/MIGRATION.md](backend/MIGRATION.md) for the repeatable export, dry-run, import, private file copy, validation, cutover, and rollback procedure. Export/import needs a temporary Supabase service role key; provide it only in `backend/.env` during migration and remove it afterward. Password hashes are deliberately not exported: users imported from Supabase must set a new Laravel password. The source database and storage remain unchanged.

In local development, `php artisan db:seed` creates the demo admin `micahalumona@gmail.com` with password `BookstoreDemo2026!`. Change it through the admin account password form if desired. Production imports assign the password configured in `ADMIN_PASSWORD` to migrated administrator accounts; choose a private strong value before importing. No verification email is sent for administrator access. If the imported customer/order uses that email, its order remains associated with that account.

## Production configuration

Deploy the Next.js app and Laravel API on the domain configured for the Paystack callback and webhook routes. Configure `LARAVEL_API_URL` and `NEXT_PUBLIC_SITE_URL` on Vercel. Set `NEXT_PUBLIC_BOOKING_URL` to the Calendly event URL to show the embedded booking calendar on the consultation page. Run `php artisan db:seed --no-interaction` to publish the learning programs and paperback/hardcover editions with their catalog prices and stock. On Laravel, configure MySQL, Redis cache/queue, SMTP or another mail transport, HTTPS `APP_URL` and `FRONTEND_URL`, Paystack test or live keys and callback/webhook URLs, private S3-compatible storage, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD`. Keep payment secrets server-side; never use a `NEXT_PUBLIC_` prefix for them. Register `PAYSTACK_WEBHOOK_URL` in the Paystack dashboard as the charge event webhook.

The eBook PDF and audiobook chapter are included in `backend/database/seeders/assets`. Local `php artisan db:seed` provisions them and the demo books. After importing production data and configuring private storage, run `php artisan db:seed --class=DigitalBooksSeeder` to place the assets in the private disk and create/update their catalog entries. The audiobook sample is served publicly as a preview; the chapter and eBook PDF are available through entitlement-checked signed URLs after verified payment.

The Next.js app forwards `PAYSTACK_WEBHOOK_URL` to Laravel's `/api/v1/webhooks/paystack` handler. Configure object storage CORS for the storefront origin to allow signed `PUT` uploads with `Content-Type`. The bucket must remain private.

For deployments, run `php artisan migrate --force` once, keep a continuously running queue worker, and configure scheduled maintenance/backup monitoring on the host. Enable TLS, restrict database access, rotate secrets, and test checkout with Paystack test credentials before live mode.

## Verification

```sh
npm run build
npm run typecheck
cd backend && php artisan test
```
