import { NextRequest, NextResponse } from "next/server";
import { getLaravelApiUrl } from "@/lib/backend-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const base = getLaravelApiUrl();

  try {
    const headers = new Headers({
      "content-type": request.headers.get("content-type") || "application/json",
      accept: "application/json",
    });
    const signature = request.headers.get("x-paystack-signature");
    if (signature) headers.set("x-paystack-signature", signature);
    const response = await fetch(new URL("/api/v1/webhooks/paystack", base), {
      method: "POST",
      headers,
      body: await request.arrayBuffer(),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    return new NextResponse(await response.arrayBuffer(), {
      status: response.status,
      headers: { "content-type": response.headers.get("content-type") || "application/json", "cache-control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "The payment API is temporarily unavailable." }, { status: 502 });
  }
}
