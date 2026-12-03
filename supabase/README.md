# Supabase setup notes

The base database schema is applied to the connected Supabase project. Dashboard changes in `migrations/202612030001_enable_dashboard_realtime.sql` add orders, order items, products, shipments, and digital entitlements to Supabase Realtime. Matching row-level security policies restrict customer events to rows they can read.

Before launch:
- Keep the Supabase Storage bucket `book-files` private. Admin uploads use signed upload URLs; customer downloads use short-lived signed URLs after entitlement checks.
- Upload only licensed book and audio assets.
- Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the appropriate Vercel environments.
- Configure `ADMIN_BOOTSTRAP_KEY` before using `/admin/setup` to set the administrator password. The target account has already been confirmed and granted the `admin` role in Supabase; setup does not send a verification email.
- Configure `FLW_SECRET_KEY`, `FLW_WEBHOOK_SECRET_HASH`, `RESEND_API_KEY`, `ORDER_FROM_EMAIL`, and either active shipping methods in `store_records` or `SHIPPING_FLAT_USD` for physical checkout.
- Customer sign-in links the Auth UUID to `customers.auth_user_id`; secure library access checks the matching purchase entitlement.
