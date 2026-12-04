/** Resolve the Laravel API for local development and deployed storefronts. */
export function getLaravelApiUrl(): string {
  const configured = process.env.LARAVEL_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  return process.env.NODE_ENV === "production"
    ? "https://admin.allocationrefundsprogram.com"
    : "http://127.0.0.1:8000";
}
