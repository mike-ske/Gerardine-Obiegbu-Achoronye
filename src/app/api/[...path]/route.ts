import { NextRequest, NextResponse } from "next/server";
import { getLaravelApiUrl } from "@/lib/backend-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const tokenCookie = "bookstore_api_token";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const base = getLaravelApiUrl();

  const target = new URL(`/api/v1/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`, base);
  // Laravel must treat every BFF request as an API request. Browser Accept headers
  // may prefer text/html, which can make auth middleware redirect to a missing route.
  const headers = new Headers({ accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  for (const name of ["x-paystack-signature", "x-request-id"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const cookieToken = request.cookies.get(tokenCookie)?.value;
  const suppliedAuthorization = request.headers.get("authorization");
  if (cookieToken) headers.set("authorization", `Bearer ${cookieToken}`);
  else if (suppliedAuthorization && suppliedAuthorization !== "Bearer cookie-session") headers.set("authorization", suppliedAuthorization);

  const authAction = path[0] === "auth" && ["login", "register"].includes(path[1] || "");
  const isLogout = path.join("/") === "auth/logout";
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  let upstream: Response;
  try {
    upstream = await fetch(target, { method: request.method, headers, body, cache: "no-store", signal: AbortSignal.timeout(30000) });
  } catch {
    return NextResponse.json({ error: "The bookstore API is temporarily unavailable." }, { status: 502 });
  }

  const bytes = await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  const responseType = upstream.headers.get("content-type");
  if (responseType) responseHeaders.set("content-type", responseType);
  responseHeaders.set("cache-control", "no-store");
  const response = new NextResponse(bytes, { status: upstream.status, headers: responseHeaders });

  if (authAction && upstream.ok) {
    try {
      const payload = JSON.parse(new TextDecoder().decode(bytes)) as { token?: string; user?: unknown };
      const authResponse = NextResponse.json({ user: payload.user }, { status: upstream.status, headers: { "cache-control": "no-store" } });
      if (payload.token) authResponse.cookies.set(tokenCookie, payload.token, {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
      });
      return authResponse;
    } catch {
      return NextResponse.json({ error: "The authentication service returned an invalid response." }, { status: 502 });
    }
  }
  if (isLogout) response.cookies.delete(tokenCookie);
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
