import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) return NextResponse.json({ error: "Session expired." }, { status: 401 });
  const { data: admin, error: roleError } = await supabaseAdmin.from("admin_users").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError || !admin) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return NextResponse.json({ email: user.email, role: admin.role, fullName: user.user_metadata?.full_name || "" });
}
