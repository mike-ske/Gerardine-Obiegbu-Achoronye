import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

async function hasAdminAccess(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) return false;
  const { data } = await supabaseAdmin.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  return Boolean(data);
}

export async function GET(request: NextRequest) {
  if (!await hasAdminAccess(request)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const { data, error } = await supabaseAdmin.from("customers").select("id,email,full_name,phone,created_at,orders(id,status,total_amount,created_at)").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load customer accounts." }, { status: 500 });
  return NextResponse.json({ customers: data || [] });
}
