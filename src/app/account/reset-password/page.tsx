"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

export default function ResetPasswordPage() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await apiFetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: params.get("token"), email: params.get("email"), password, password_confirmation: confirmation }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "This password reset link is invalid or expired.");
      setMessage(data.message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "We could not reset your password."); }
    finally { setBusy(false); }
  }
  return <section className="section-pad"><div className="container narrow-panel"><span className="eyebrow">ACCOUNT SECURITY</span><h1>Choose a new password</h1>{params.get("token") ? <form onSubmit={submit} className="stacked-form"><label>New password<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><label>Confirm new password<input type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} required /></label><button className="button button-gold" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>{error && <p className="form-error" role="alert">{error}</p>}{message && <p role="status">{message} <Link href="/account">Sign in</Link></p>}</form> : <p className="lead">This reset link is incomplete. Request a fresh password reset from the <Link href="/account">sign in page</Link>.</p>}</div></section>;
}
