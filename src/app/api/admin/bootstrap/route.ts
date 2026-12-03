import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const targetEmail = "micahalumona@gmail.com";
const schema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  setupKey: z.string().min(24),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success || parsed.data.email !== targetEmail) {
    return NextResponse.json({ error: "Enter the configured account email, a password of at least 12 characters, and the setup key." }, { status: 400 });
  }

  const { email, password, setupKey } = parsed.data;
  const expected = process.env.ADMIN_BOOTSTRAP_KEY;
  if (!expected || setupKey !== expected) {
    return NextResponse.json({ error: "Administrator setup is not enabled or the setup key is incorrect. Add ADMIN_BOOTSTRAP_KEY in Vercel first." }, { status: 403 });
  }

  const { data: admins, error: adminsError } = await supabaseAdmin.from("admin_users").select("user_id");
  if (adminsError) return NextResponse.json({ error: "Could not verify the administrator setup state." }, { status: 500 });

  // Reuse an existing confirmed sign-in when present; the matching customer and
  // order history stay intact while the account is linked to the admin role.
  const { data: userPage, error: listError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) return NextResponse.json({ error: "Could not locate the account for setup." }, { status: 500 });
  let user = userPage.users.find((candidate) => candidate.email?.toLowerCase() === email);
  let createdHere = false;
  if (admins?.length && (!user || admins.length !== 1 || admins[0].user_id !== user.id)) {
    return NextResponse.json({ error: "Administrator setup has already been completed." }, { status: 409 });
  }
  const alreadyAdmin = Boolean(user && admins?.some((admin) => admin.user_id === user!.id));

  if (user) {
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: { ...user.user_metadata, full_name: "Micah Alumona" },
    });
    if (error || !data.user) return NextResponse.json({ error: "Could not set the account password." }, { status: 400 });
    user = data.user;
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Micah Alumona" },
    });
    if (error || !data.user) return NextResponse.json({ error: error?.message || "Could not create the account." }, { status: 400 });
    user = data.user;
    createdHere = true;
  }

  const { error: customerError } = await supabaseAdmin.from("customers").upsert(
    { email, full_name: "Micah Alumona", auth_user_id: user.id },
    { onConflict: "email" },
  );
  if (customerError) {
    if (createdHere) await supabaseAdmin.auth.admin.deleteUser(user.id);
    return NextResponse.json({ error: "Could not link the existing customer record. No order history was changed." }, { status: 500 });
  }

  if (!alreadyAdmin) {
    const { error: grantError } = await supabaseAdmin.from("admin_users").insert({ user_id: user.id, role: "admin" });
    if (grantError) {
      if (createdHere) await supabaseAdmin.auth.admin.deleteUser(user.id);
      return NextResponse.json({ error: "The account was linked, but administrator access could not be granted." }, { status: 500 });
    }
  }

  return NextResponse.json({ success: true, message: "Administrator access is ready. Sign in with your email and the password you chose." });
}
