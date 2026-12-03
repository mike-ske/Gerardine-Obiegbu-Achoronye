# Supabase setup notes

The database schema was applied to the connected Supabase project. The Vercel project has the Supabase Marketplace integration variables configured for Preview and Production.

Before launch:
- Confirm the Supabase Storage bucket `book-files` is private.
- Upload only licensed book and audio assets.
- Set `ebook_storage_path` and `audio_storage_path` for the relevant product records.
- Create the first administrator using Supabase Auth, then insert the exact auth user UUID into `public.admin_users` using the SQL editor as the project owner.
- Link customers' Auth UUID to `customers.auth_user_id` after sign-up. Checkout currently supports guest orders; secure library access requires a linked signed-in customer.
