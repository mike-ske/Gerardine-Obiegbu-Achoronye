# Gerardine Bookstore — production rebuild

This branch contains the first backend foundation for a secure bookstore. It is intentionally not enabled for live payments yet.

## Architecture
- Next.js application and Node.js route handlers on Vercel
- Supabase Postgres, Auth and private Storage
- Flutterwave hosted checkout and server-side transaction verification
- Resend order confirmation emails

## Required Vercel environment variables
Copy names from `.env.example` into Vercel Preview and Production. Supabase integration values are already provisioned on the connected Vercel project; map the Supabase URL and service-role key to `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (or use the `STORAGE_SUPABASE_*` names read by the server client). Never expose service-role or Flutterwave secret keys with a `NEXT_PUBLIC_` prefix.

Required before enabling checkout:
- `FLW_SECRET_KEY`: Flutterwave secret key, stored only on Vercel server environments
- `FLW_WEBHOOK_SECRET_HASH`: exact webhook secret hash configured in Flutterwave
- `NEXT_PUBLIC_SITE_URL`: deployed site URL
- `SHIPPING_FLAT_USD`: confirmed shipping amount for physical orders
- `RESEND_API_KEY` and `ORDER_FROM_EMAIL`: transactional email sender

## Database
The Supabase migration creates products, customers, orders, order items, entitlements, payment events, shipments, inventory movements and admin users. It enables RLS and creates a private `book-files` Storage bucket.

## Important launch blockers
1. Confirm Flutterwave has enabled USD checkout for this merchant account and the desired settlement currency. Payment methods/currency availability depend on the merchant account and country.
2. Add real PDF and audiobook files to the private bucket and set their storage paths on the product records.
3. Configure shipping rates, carriers, stock counts and tracking process.
4. Create the first admin in Supabase Auth, then insert that user's UUID into `public.admin_users` using a trusted admin-only process.
5. Build and test customer library, signed download/stream URLs, admin interface, payment return page and refund handling before production launch.
6. Test in Flutterwave test mode; do not use live credentials until KYC and end-to-end verification pass.

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

The storefront preview deliberately does not accept orders until all production settings and protected digital delivery are complete.
