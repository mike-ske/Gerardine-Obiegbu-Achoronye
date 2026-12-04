import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getLaravelApiUrl } from "@/lib/backend-url";

async function hasValidSession(endpoint: "auth/me" | "admin/session") {
  const token = (await cookies()).get("bookstore_api_token")?.value;
  if (!token) return false;
  try {
    const response = await fetch(`${getLaravelApiUrl()}/api/v1/${endpoint}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  if (!(await hasValidSession("admin/session"))) redirect("/admin/login");
}

export async function requireCustomer(next: string) {
  if (!(await hasValidSession("auth/me"))) {
    redirect(`/account?next=${encodeURIComponent(next)}`);
  }
}
