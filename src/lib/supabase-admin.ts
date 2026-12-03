import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.STORAGE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.STORAGE_SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) throw new Error("Missing server-side Supabase configuration");

export const supabaseAdmin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
