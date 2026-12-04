"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { apiFetch } from "@/lib/api-client";
import { bookstoreAuth } from "@/lib/auth-client";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const { data, error } = await bookstoreAuth.auth.signInWithPassword({ email, password });
      if (error || !data.session) throw error || new Error("Check your email and password, then try again.");
      const response = await apiFetch("/api/admin/session", { headers: { Authorization: `Bearer ${data.session.access_token}` } });
      if (!response.ok) throw new Error("This account does not have administrator access.");
      router.push("/admin");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "We could not sign you in. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="secure-auth-page"><div className="secure-auth-card"><div className="secure-auth-form">
    <Link href="/" className="secure-auth-brand"><Image src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore" width={48} height={48}/><span><b>GERARDINE E. O.</b><small>BOOKSTORE ADMIN</small></span></Link>
    <span className="eyebrow">ADMINISTRATOR ACCESS</span><h1>Welcome back</h1><p className="secure-auth-subtitle">Sign in to manage books, orders and your store.</p>
    <form onSubmit={submit}><label>Email address<input type="email" value={email} onChange={event=>setEmail(event.target.value)} autoComplete="username" required/></label><label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} autoComplete="current-password" required/></label><button className="button button-gold button-full" disabled={busy}>{busy ? "Verifying access…" : "Sign in securely"}</button></form>
    {message&&<p className="form-error" role="alert">{message}</p>}<Link className="admin-back-link" href="/">Back to bookstore</Link>
  </div><aside className="secure-auth-visual admin-auth-visual"><div className="secure-auth-visual-copy"><span>GERARDINE BOOKSTORE</span><h2>Thoughtful stories.<br/>Purposeful service.</h2><p>Your secure workspace for orders, inventory and customer care.</p></div></aside></div></section>;
}
