import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const schema = z.object({ productId: z.string().uuid(), contentType: z.string().min(1), size: z.number().int().positive().max(500 * 1024 * 1024) });
const audioTypes: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/x-m4a": "m4a" };

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const { data: admin } = await supabaseAdmin.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Choose a supported file under 500 MB." }, { status: 400 });
  const { productId, contentType } = parsed.data;
  const { data: product, error } = await supabaseAdmin.from("products").select("id,format").eq("id", productId).maybeSingle();
  if (error || !product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  const extension = product.format === "ebook" ? (contentType === "application/pdf" ? "pdf" : null) : product.format === "audiobook" ? audioTypes[contentType] : null;
  if (!extension) return NextResponse.json({ error: product.format === "ebook" ? "eBook uploads must be PDF files." : "Audiobook uploads must be MP3, M4A, or AAC files." }, { status: 400 });

  const path = `${productId}/${randomUUID()}.${extension}`;
  const { data: signed, error: signedError } = await supabaseAdmin.storage.from("book-files").createSignedUploadUrl(path, { upsert: false });
  if (signedError || !signed?.token) return NextResponse.json({ error: "Could not prepare secure upload." }, { status: 500 });
  return NextResponse.json({ path, token: signed.token });
}
