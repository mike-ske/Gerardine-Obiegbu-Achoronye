"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/products";
import { bookstoreAuth } from "@/lib/auth-client";

type Program = { slug: string; title: string; description?: string | null; format: string; price: number | string; currency: string };
const savedPrograms: Record<string, Program> = {
  "christian-family-usd": { slug: "christian-family-usd", title: "The Christian Family", description: "Explore faith, communication, parenting and shared values that can help build a supportive home.", format: "program", price: 35, currency: "USD" },
  "integral-wellness-usd": { slug: "integral-wellness-usd", title: "Good Habits for Integral Wellness", description: "Consider sustainable habits for spiritual, emotional and physical wellbeing.", format: "program", price: 29, currency: "USD" },
  "striking-life-balance-usd": { slug: "striking-life-balance-usd", title: "Striking Life Balance", description: "Explore priorities as you balance professional responsibilities, self-health and family life.", format: "program", price: 29, currency: "USD" },
  "questions-and-answers-usd": { slug: "questions-and-answers-usd", title: "Most Asked Questions and Answers", description: "Make space for honest questions about faith, relationships, personal growth, hardship and purpose.", format: "program", price: 19, currency: "USD" },
  "christian-mentoring-usd": { slug: "christian-mentoring-usd", title: "Christian Mentoring for Successful Life", description: "Faith-centered guidance, reflection and accountability as you move forward.", format: "program", price: 99, currency: "USD" },
  "life-purpose-coaching-usd": { slug: "life-purpose-coaching-usd", title: "Life Purpose Coaching", description: "Explore your gifts, values and experiences, then connect them with meaningful goals.", format: "program", price: 49, currency: "USD" },
};

export default function ProgramEnrollmentPage() {
  return <Suspense fallback={<section className="section-pad"><div className="container narrow-panel"><p>Preparing your enrollment…</p></div></section>}><ProgramEnrollmentForm /></Suspense>;
}

function ProgramEnrollmentForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = searchParams.get("course") || "";
  const [program, setProgram] = useState<Program | null>(() => savedPrograms[slug] || null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signup");
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [usdToNgnRate, setUsdToNgnRate] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setProgram(savedPrograms[slug] || null);
    setError("");
    apiFetch("/api/checkout").then((response) => response.json()).then((data) => {
      const rate = Number(data.usdToNgnRate);
      if (active && Number.isFinite(rate) && rate > 0) setUsdToNgnRate(rate);
    }).catch(() => { /* The server still validates the configured conversion rate at payment time. */ });
    apiFetch("/api/catalog?format=program").then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Programs could not be loaded.");
        return data.products as Program[];
      }).then((products) => {
      if (!active) return;
      const selected = products.find((item) => item.slug === slug);
      if (selected) {
        const validPrice = selected.price !== null && selected.price !== undefined && String(selected.price).trim() !== "" && Number.isFinite(Number(selected.price)) && Number(selected.price) >= 0;
        setProgram({ ...selected, price: validPrice ? selected.price : savedPrograms[selected.slug]?.price ?? "", currency: selected.currency || "USD" });
      }
    }).catch(() => { /* Saved program details keep the form available if the catalog is temporarily offline. */ });
    bookstoreAuth.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        setSignedIn(true);
        setEmail(data.session.user.email || "");
        setName(data.session.user.user_metadata?.full_name || "");
      }
    }).catch(() => { /* Enrollment can still continue as a new learner. */ });
    return () => { active = false; };
  }, [slug]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!program) throw new Error("Choose an available learning program to continue.");
      let session = (await bookstoreAuth.auth.getSession()).data.session;
      if (!session) {
        if (authMode === "signup") {
          const result = await bookstoreAuth.auth.signUp({ email, password, options: { data: { full_name: name } } });
          if (result.error || !result.data.session) throw result.error || new Error("Your account could not be created.");
          session = result.data.session;
        } else {
          const result = await bookstoreAuth.auth.signInWithPassword({ email, password });
          if (result.error || !result.data.session) throw result.error || new Error("Sign in to continue enrollment.");
          session = result.data.session;
        }
      }
      const response = await apiFetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ email: session.user.email || email, fullName: name || session.user.user_metadata?.full_name || "", phone, items: [{ slug: program.slug, quantity: 1 }] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.message || "Secure checkout could not be started.");
      if (!result.checkoutUrl) throw new Error("The payment provider did not return a checkout link. Please try again.");
      window.location.assign(result.checkoutUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Please check your details and try again.");
      setBusy(false);
    }
  }

  if (!program) return <section className="section-pad"><div className="container narrow-panel"><span className="eyebrow">PROGRAM ENROLLMENT</span><h1 className="page-title">Program unavailable</h1><p>{error || "We could not find that learning program."}</p><Link href="/programs" className="button button-dark">Browse programs</Link></div></section>;

  const ngnAmount = program.currency === "USD" && usdToNgnRate ? Math.round(Number(program.price) * usdToNgnRate * 100) / 100 : null;

  return <section className="section-pad"><div className="container checkout-layout"><div><span className="eyebrow">PROGRAM ENROLLMENT</span><h1 className="page-title">Join {program.title}</h1><p className="lead">Share your contact details, then continue to secure payment. Your enrollment is confirmed after payment verification.</p><form className="checkout-form" onSubmit={submit}>
    <h2>Your details</h2><label>Full name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} maxLength={120}/></label><label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required readOnly={signedIn}/></label><label>Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required/></label>
    {!signedIn && <><h2>{authMode === "signup" ? "Create your learner account" : "Sign in to your learner account"}</h2><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={authMode === "signup" ? "new-password" : "current-password"} minLength={8} required/></label><p className="enrollment-auth-switch">{authMode === "signup" ? "Already enrolled before?" : "New to the learning programs?"} <button type="button" onClick={() => setAuthMode(authMode === "signup" ? "signin" : "signup")}>{authMode === "signup" ? "Sign in" : "Create an account"}</button></p></>}
    <div className="payment-note"><span><strong>Secure payment with Paystack</strong><small>{ngnAmount !== null ? "The USD enrollment price is converted to NGN at the displayed rate. Paystack will charge the NGN amount shown." : "You’ll continue to Paystack. Access to the program is added to your learner account after payment is verified."}</small></span></div>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-gold button-full" type="submit" disabled={busy || (program.currency === "USD" && !usdToNgnRate)}>{busy ? "Preparing secure payment…" : ngnAmount !== null ? `Pay ${formatPrice(ngnAmount, "NGN")} with Paystack` : `Continue to payment · ${program.currency}`}</button><Link href="/programs" className="continue-shopping">Back to all programs</Link>
  </form></div><aside className="order-summary"><span className="eyebrow">YOUR PROGRAM</span><h2>{program.title}</h2><p>{program.description || "A guided learning program for faith and everyday life."}</p><div className="summary-total"><span>Enrollment price</span><strong>{formatPrice(program.price, program.currency)}</strong></div>{ngnAmount !== null && <><div className="summary-total"><span>Paystack amount</span><strong>{formatPrice(ngnAmount, "NGN")}</strong></div><small>Converted at 1 USD = {formatPrice(usdToNgnRate!, "NGN")}.</small></>}</aside></div></section>;
}
