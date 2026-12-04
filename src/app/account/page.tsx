"use client";
import { apiFetch } from "@/lib/api-client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { bookstoreAuth } from "@/lib/auth-client";
import Icon from "@/components/icon";
import AuthImageCarousel from "@/components/auth-image-carousel";

function accountReturnPath() {
  const requested = new URLSearchParams(window.location.search).get("next");
  return requested?.startsWith("/account/") || requested === "/library" ? requested : "/account/dashboard";
}

export default function Account() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let mounted = true;
    bookstoreAuth.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session) router.replace(accountReturnPath());
      else setCheckingSession(false);
    });
    const { data } = bookstoreAuth.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace(accountReturnPath());
    });
    return () => { mounted = false; data.subscription.unsubscribe(); };
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      if (mode === "forgot") {
        const response = await apiFetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not request a reset link.");
        setMessage(data.message);
      } else if (mode === "signup") {
        const { data, error } = await bookstoreAuth.auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) throw error;
        if (data.session) router.replace("/account/dashboard");
        else setMessage("Your account is ready. Sign in to access your library.");
      } else {
        const { data, error } = await bookstoreAuth.auth.signInWithPassword({ email, password });
        if (error || !data.session) throw error || new Error("Check your email and password, then try again.");
        router.replace(accountReturnPath());
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "We could not complete that request. Please try again."); }
    finally { setBusy(false); }
  }

  if (checkingSession) return <section className="secure-auth-page"><div className="account-redirect-card"><Image src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore" width={48} height={48}/><p>Checking your reader account…</p></div></section>;

  return <section className="secure-auth-page"><div className="secure-auth-card account-auth-card">
    <motion.div className="secure-auth-form" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .5 }}>
      <Link href="/" className="secure-auth-brand"><Image src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore" width={48} height={48}/><span><b>GERARDINE E. O.</b><small>AUTHOR · THE PILGRIM’S JOURNEY</small></span></Link>
      <span className="eyebrow">YOUR READER SPACE</span><h1 className="page-title">Your account</h1><p className="lead">Sign in or create an account to access your books and track your orders.</p>
      <div className="account-perks"><p><Icon name="book"/> Read your purchased eBooks and audiobooks</p><p><Icon name="package"/> Check your orders and delivery updates</p><p><Icon name="shield"/> Your account is protected by your password</p></div>
    </motion.div>
    <motion.div className="auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .1 }}>
      <div className="auth-tabs"><button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setMessage(""); setError(""); }}>Sign in</button><button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); setError(""); }}>Create account</button></div>
      <form onSubmit={submit}>{mode === "signup" && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} autoComplete="name"/></label>}<label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email"/></label>{mode !== "forgot" && <><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"}/><small>Use at least 8 characters.</small></label><button className="button button-gold button-full" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create my account"}</button></>}{mode === "forgot" && <button className="button button-gold button-full" disabled={busy}>{busy ? "Sending…" : "Email me a reset link"}</button>}</form>
      {mode === "signin" && <button type="button" className="auth-help" onClick={() => { setMode("forgot"); setMessage(""); setError(""); }}>Forgot password?</button>}{mode === "forgot" && <button type="button" className="auth-help" onClick={() => setMode("signin")}>Back to sign in</button>}<p className="auth-help">Bought a book as a guest? Use the same email to find your order.</p>
      <AnimatePresence>{message && <motion.p className="form-message success-message" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{message}</motion.p>}{error && <motion.p className="form-error" role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{error}</motion.p>}</AnimatePresence>
    </motion.div><AuthImageCarousel/>
  </div></section>;
}
