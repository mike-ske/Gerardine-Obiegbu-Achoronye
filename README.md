# Gerardine Bookstore — production rebuild

This branch connects the storefront and reader/admin dashboards to the Supabase bookstore backend. Checkout requires active Flutterwave credentials and verified payment events before an order is marked paid.

## Architecture
- Next.js application and Node.js route handlers on Vercel
- Supabase Postgres, Auth and private Storage
- Flutterwave hosted checkout and server-side transaction verification
- Resend order confirmation emails

## Required Vercel environment variables
Copy names from `.env.example` into Vercel Preview and Production. Supabase integration values are already provisioned on the connected Vercel project; map the Supabase URL and service-role key to `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (or use the `STORAGE_SUPABASE_*` names read by the server client). Never expose service-role or Flutterwave secret keys with a `NEXT_PUBLIC_` prefix.

Required to enable checkout and notifications:
- `FLW_SECRET_KEY`: Flutterwave secret key, stored only on Vercel server environments
- `FLW_WEBHOOK_SECRET_HASH`: exact webhook secret hash configured in Flutterwave
- `NEXT_PUBLIC_SITE_URL`: deployed site URL
- Active shipping methods configured from Admin → Shipping & delivery, or `SHIPPING_FLAT_USD` as the fallback physical delivery rate
- `RESEND_API_KEY` and `ORDER_FROM_EMAIL`: transactional email sender
- `ADMIN_BOOTSTRAP_KEY`: private key for setting the confirmed admin account password at `/admin/setup`

## Database
The Supabase migration creates products, customers, orders, order items, entitlements, payment events, shipments, inventory movements and admin users. It enables RLS and creates a private `book-files` Storage bucket.

## Important launch blockers
1. Confirm Flutterwave has enabled USD checkout for this merchant account and the desired settlement currency.
2. Upload licensed PDF and audiobook files through Admin → eBooks / Audiobooks; files remain in the private `book-files` bucket.
3. Set the shipping methods, rates, stock counts, carriers and tracking details in the admin dashboard.
4. The connected account `micahalumona@gmail.com` is already confirmed and has the `admin` role. Set its password at `/admin/setup` with the private key before sign-in if you need a new password.
5. Configure the environment variables in Vercel, deploy this branch, and verify payment and email flows in Flutterwave test mode before using live credentials.

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

Checkout reports missing payment or shipping configuration and refuses to start an order when the required settings are absent. Digital files are delivered through short-lived signed URLs after purchase entitlement checks.
