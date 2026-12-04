# Supabase to Laravel migration runbook

The importer is resumable and idempotent for the mapped records. It does not delete or mutate Supabase data. Always take a database backup before import, retain the original Supabase project until reconciliation and cutover are complete, and do not expose an export file publicly.

## 1. Prepare the Laravel target

Provision a new MySQL database and private S3-compatible bucket. Configure `backend/.env` with MySQL, Redis, mail, storage, and application URLs, then:

```sh
cd backend
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --seed
```

Keep the target empty before the first migration. The migration command upserts UUIDs from the source, preserving the original IDs and relationships.

## 2. Export Supabase records

Create a temporary Supabase service role key with access to the source project's Auth admin API, PostgREST tables, and private `book-files` objects. Add it only to `backend/.env`:

```dotenv
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<temporary-service-role-key>
```

Then export to a protected file within Laravel's private storage:

```sh
php artisan bookstore:migrate-supabase --export=migration/source-export.json
```

The JSON export is created with owner-only file permissions. It contains an allowlisted set of Auth user fields and does not include password hashes or storage object bytes. Read the command result: a non-zero exit or any `errors` in the export means the source export is incomplete and must not be imported as complete.

## 3. Dry-run and import

Inspect table counts and relationships before writing target rows:

```sh
php artisan bookstore:migrate-supabase --import=migration/source-export.json --dry-run
```

Run the import, including copying digital book files into the configured private destination disk:

```sh
php artisan bookstore:migrate-supabase --import=migration/source-export.json --copy-storage
```

The command writes a private JSON report under `storage/app/migration-reports/`. Review `errors`, `skipped`, and `relationships`; reconcile counts for customers, users, books, orders, order items, purchases, payment events, shipments, and storage files. Re-running the import is safe for mapped UUID rows. Do not switch traffic if the source export or import report contains errors or unexplained count differences.

### Data and authentication behavior

- Mapped source tables: `profiles`, `customers`, `products`, `orders`, `order_items`, `entitlements`, `payment_events`, `shipments`, `inventory_movements`, `admin_users`, `store_records`, and `customer_records`, plus Supabase Auth users.
- Source user UUIDs and order/customer/product UUIDs are preserved. Order history is copied as-is and the source is not changed.
- Supabase password hashes are not exported. Imported customers receive random unusable passwords and `password_reset_required=true`, so they can use the password reset flow. Imported administrators receive the private `ADMIN_PASSWORD` value configured in `backend/.env` and can sign in immediately without a verification email.
- Storage objects are copied from the private `book-files` bucket only when `--copy-storage` is specified. Destination storage must be configured first.
- Coupons, review moderation, and staff invitation workflows are intentionally not part of this migration.

## 4. Verify and cut over

1. Back up the target database and export report. Keep the source project available and read-only during the verification window.
2. Compare source/export/import totals and inspect representative orders, shipping state, customer links, and purchase entitlements. Confirm purchased digital files return short-lived signed downloads only to entitled customers.
3. In Paystack test mode, verify a successful transaction, invalid signature, duplicate webhook, amount/currency mismatch, and failed checkout. Confirm only successful verified payments create digital entitlements.

### Paystack checkout currency

The catalogue keeps its USD prices. Set `PAYSTACK_CURRENCY=NGN` and configure `USD_TO_NGN_RATE` (NGN per USD) in the backend environment. The server converts the complete USD order, including USD shipping, to NGN before creating the Paystack transaction. Orders retain the original USD totals and store the NGN payment amount and exchange rate separately so verification compares against the exact amount charged. Update the configured rate when your checkout rate changes.
4. Test customer and administrator login, password reset, account isolation, stock updates, order tracking, queued notification delivery, catalog changes, and file upload/download.
5. Stop writes to the old app for the final delta/cutover window. This command is a one-time snapshot exporter, not a live CDC replicator; any writes after the snapshot need a final export and idempotent import before routing traffic.
6. Point Vercel `LARAVEL_API_URL` to Laravel, set the correct frontend origin in `FRONTEND_URL`, configure the Paystack webhook URL, and run smoke checks.
7. Retain Supabase backups and the source project through the agreed rollback window. Remove the temporary Supabase service key from `backend/.env` and rotate it after migration.

After source products and orders are imported, configure the private storage disk and run `php artisan db:seed --class=DigitalBooksSeeder` to copy the included eBook/audio assets and attach them to the two digital catalog editions. Existing edition prices are retained; new local editions use the storefront demo prices.

## Backup and rollback

Use your MySQL provider's managed point-in-time backups. A manual logical backup can be made with `mysqldump --single-transaction --routines --triggers <database> > bookstore-backup.sql`; encrypt and store it outside the web root. Restore only into a separate recovery database first and validate it before replacing a target.

Rollback means routing the frontend back to the unchanged Supabase-backed release and restoring the source app's write path. Do not try to reverse-import Laravel data into Supabase automatically: there is no reverse migration command, and writes made after cutover need an explicit reconciliation plan.
