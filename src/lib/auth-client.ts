"use client";

import { apiFetch } from "@/lib/api-client";

type ApiUser = { id: string; email: string; name?: string; full_name?: string; phone?: string | null; roles?: string[]; password_reset_required?: boolean };
type Session = { access_token: string; token_type: "bearer"; user: ApiUser & { user_metadata: { full_name?: string } } };
type AuthEvent = "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED";

function sessionFor(user: ApiUser | null): Session | null {
  return user ? { access_token: "cookie-session", token_type: "bearer", user: { ...user, user_metadata: { full_name: user.full_name || user.name } } } : null;
}
function emit(event: AuthEvent, session: Session | null) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("bookstore:auth", { detail: { event, session } }));
}
async function authRequest(path: string, body?: unknown) {
  const response = await apiFetch(path, { method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || "Authentication request failed.");
  return data;
}

export const bookstoreAuth = {
  auth: {
  async getSession() {
    try { const data = await authRequest("/api/auth/me"); return { data: { session: sessionFor(data.user) }, error: null }; }
    catch { return { data: { session: null }, error: null }; }
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    try { const data = await authRequest("/api/auth/login", { email, password }); const session = sessionFor(data.user); emit("SIGNED_IN", session); return { data: { session, user: session?.user }, error: null }; }
    catch (error) { return { data: { session: null, user: null }, error: error instanceof Error ? error : new Error("Sign-in failed.") }; }
  },
  async signUp({ email, password, options }: { email: string; password: string; options?: { data?: { full_name?: string } } }) {
    try { const data = await authRequest("/api/auth/register", { email, password, password_confirmation: password, name: options?.data?.full_name || email.split("@")[0] }); const session = sessionFor(data.user); emit("SIGNED_IN", session); return { data: { session, user: session?.user }, error: null }; }
    catch (error) { return { data: { session: null, user: null }, error: error instanceof Error ? error : new Error("Registration failed.") }; }
  },
  async signOut() { try { await apiFetch("/api/auth/logout", { method: "POST" }); } finally { emit("SIGNED_OUT", null); } return { error: null }; },
  async updateUser({ data }: { data: { full_name?: string; phone?: string } }) {
    try { const response = await apiFetch("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: data.full_name, phone: data.phone }) }); const result = await response.json(); if (!response.ok) throw new Error(result.message || result.error || "Profile update failed."); const session = sessionFor(result.user); emit("USER_UPDATED", session); return { data: { user: session?.user }, error: null }; }
    catch (error) { return { data: { user: null }, error: error instanceof Error ? error : new Error("Profile update failed.") }; }
  },
  onAuthStateChange(callback: (event: AuthEvent, session: Session | null) => void) {
    const listener = (event: Event) => { const detail = (event as CustomEvent<{ event: AuthEvent; session: Session | null }>).detail; callback(detail.event, detail.session); };
    window.addEventListener("bookstore:auth", listener);
    return { data: { subscription: { unsubscribe: () => window.removeEventListener("bookstore:auth", listener) } } };
  },
  },
};
