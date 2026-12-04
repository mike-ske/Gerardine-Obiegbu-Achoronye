"use client";

/** Same-origin API client; the Next.js BFF keeps Sanctum tokens in HttpOnly cookies. */
export async function apiFetch(input: string, init: RequestInit = {}, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  if (init.signal) init.signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    return await fetch(input, { ...init, credentials: "same-origin", cache: "no-store", signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}
