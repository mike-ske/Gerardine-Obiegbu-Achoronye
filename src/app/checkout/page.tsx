"use client";
import { apiFetch } from "@/lib/api-client";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/components/cart-context";
import { formatPrice } from "@/lib/products";
import Icon from "@/components/icon";
import { bookstoreAuth } from "@/lib/auth-client";

type Product = { slug: string; title: string; format: string; price: number | string; currency: string };
type ShippingMethod = { id: string; title: string; description: string; rate: number | string };

export default function CheckoutPage() {
  const { items } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [fallbackRate, setFallbackRate] = useState<number | null>(null);
  const [usdToNgnRate, setUsdToNgnRate] = useState<number | null>(null);
  const [paymentCurrency, setPaymentCurrency] = useState("NGN");
  const [shippingMethodId, setShippingMethodId] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/api/catalog").then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Catalogue could not be loaded."); return d; }),
      apiFetch("/api/checkout").then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Delivery options could not be loaded."); return d; }),
    ]).then(([catalog, shipping]) => { if (active) { setProducts(catalog.products || []); setShippingMethods(shipping.methods || []); setFallbackRate(shipping.fallbackRate); setUsdToNgnRate(shipping.usdToNgnRate !== null && shipping.usdToNgnRate !== undefined && Number.isFinite(Number(shipping.usdToNgnRate)) && Number(shipping.usdToNgnRate) > 0 ? Number(shipping.usdToNgnRate) : null); setPaymentCurrency(shipping.paymentCurrency || "NGN"); setShippingMethodId(shipping.methods?.[0]?.id || ""); } }).catch((e) => { if (active) setError(e instanceof Error ? e.message : "Checkout details could not be loaded."); }).finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void bookstoreAuth.auth.getSession().then(async ({ data }) => {
      const session = data.session;
      if (!active || !session) return;
      setEmail(session.user.email || "");
      setFullName(session.user.user_metadata?.full_name || "");
      const response = await apiFetch("/api/account/records?module=addresses", { headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) return;
      const result = await response.json();
      const saved = result.records?.[0];
      if (active && saved) { setPhone(String(saved.data?.phone || "")); setLine1(String(saved.data?.line1 || "")); setCity(String(saved.data?.city || "")); setState(String(saved.data?.state || "")); setPostalCode(String(saved.data?.postalCode || "")); setCountry(String(saved.data?.country || "Nigeria")); }
    });
    return () => { active = false; };
  }, []);

  const lines = useMemo(() => items.map((item) => ({ item, product: products.find((product) => product.slug === item.slug) })).filter((line): line is { item: typeof items[number]; product: Product } => Boolean(line.product)), [items, products]);
  const currencies = [...new Set(lines.map((line) => line.product.currency))];
  const currency = currencies[0] || "USD";
  const subtotal = currencies.length === 1 ? lines.reduce((sum, line) => sum + Number(line.product.price) * line.item.quantity, 0) : 0;
  const hasPhysical = lines.some((line) => line.product.format === "paperback" || line.product.format === "hardcover");
  const selectedShipping = Number(shippingMethods.find((method) => method.id === shippingMethodId)?.rate ?? fallbackRate ?? 0);
  const usdOrderTotal = subtotal + (hasPhysical ? selectedShipping : 0);
  const convertedTotal = currency === "USD" && paymentCurrency === "NGN" && usdToNgnRate ? Math.round(usdOrderTotal * usdToNgnRate * 100) / 100 : null;
  const requiresAccount = lines.some((line) => line.product.format === "program");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!lines.length) throw new Error("Your cart is empty.");
      if (currencies.length > 1) throw new Error("Use one currency per order. Remove items priced in another currency to continue.");
      const { data: { session } } = await bookstoreAuth.auth.getSession();
      if (requiresAccount && !session) throw new Error("Sign in or create an account before enrolling in a learning program.");
      const response = await apiFetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json", ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) }, body: JSON.stringify({ email, fullName, phone, items: lines.map((line) => ({ slug: line.item.slug, quantity: line.item.quantity })), ...(hasPhysical ? { shipping: { name: fullName, phone, line1, city, state, postalCode, country }, ...(shippingMethods.length ? { shippingMethodId } : {}) } : {}) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout could not be started.");
      window.location.assign(data.checkoutUrl);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Please check your details and try again."); setBusy(false); }
  }

  if (catalogLoading) return <section className="section-pad"><div className="container narrow-panel"><p>Loading your secure checkout…</p></div></section>;
  if (!items.length || !lines.length) return <section className="section-pad"><div className="container narrow-panel"><span className="eyebrow">CHECKOUT</span><h1>{items.length ? "Your cart items are unavailable" : "Your cart is empty"}</h1><p>{error || "Add an available edition before proceeding to checkout."}</p><Link href="/books" className="button button-dark">Browse the editions</Link></div></section>;

  return <section className="section-pad"><div className="container checkout-layout"><div><span className="eyebrow">SECURE CHECKOUT</span><h1 className="page-title">Complete your order</h1><form className="checkout-form" onSubmit={submit}>
    <h2>Contact information</h2><label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required minLength={2}/></label><label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required/></label><label>Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required/></label>
    {hasPhysical && <><h2>Shipping address</h2>{shippingMethods.length > 0 && <label>Delivery method<select required value={shippingMethodId} onChange={(event) => setShippingMethodId(event.target.value)}>{shippingMethods.map((method) => <option value={method.id} key={method.id}>{method.title} — {formatPrice(method.rate, currency)}{method.description ? ` · ${method.description}` : ""}</option>)}</select></label>}<label>Street address<input value={line1} onChange={(event) => setLine1(event.target.value)} autoComplete="street-address" required/></label><div className="form-two"><label>City<input value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" required/></label><label>State / Region<input value={state} onChange={(event) => setState(event.target.value)} autoComplete="address-level1"/></label></div><div className="form-two"><label>Postal code<input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} autoComplete="postal-code"/></label><label>Country<input value={country} onChange={(event) => setCountry(event.target.value)} autoComplete="country-name" required/></label></div></>}
    {currencies.length > 1 && <p className="form-error" role="alert">Your cart has items in different currencies. Use one currency per order.</p>}{requiresAccount && <p className="payment-note"><Icon name="shield" size={20}/><span><strong>Account needed for enrollment</strong><small><Link href="/account?next=/checkout">Sign in or create an account</Link> to complete your learning program enrollment.</small></span></p>}<div className="payment-note"><Icon name="shield" size={20}/><span><strong>Secure payment with Paystack</strong><small>{convertedTotal !== null ? "Your USD total is converted to NGN at the displayed rate; Paystack will charge the NGN amount shown." : "You’ll be redirected to Paystack to complete payment. Your order is confirmed only after payment is verified."}</small></span></div>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-gold button-full" type="submit" disabled={busy || currencies.length > 1 || (currency === "USD" && paymentCurrency === "NGN" && !usdToNgnRate)}>{busy ? "Preparing secure payment…" : convertedTotal !== null ? `Pay ${formatPrice(convertedTotal, "NGN")} with Paystack` : `Continue to payment · ${currency}`}</button><Link href="/cart" className="continue-shopping">Return to cart</Link>
  </form></div><aside className="order-summary"><h2>Your order</h2>{lines.map(({ item, product }) => <div className="checkout-item" key={item.slug}><Image src="/images/pilgrims-journey-cover.jpg" alt="" width={52} height={70}/><span>{product.format}<small>Qty {item.quantity}</small></span><strong>{formatPrice(Number(product.price) * item.quantity, product.currency)}</strong></div>)}{currencies.length === 1 && <><div className="summary-total"><span>Subtotal</span><strong>{formatPrice(subtotal, currency)}</strong></div><p>{hasPhysical ? `Delivery: ${shippingMethods.find((method) => method.id === shippingMethodId)?.title || "Standard"} · ${shippingMethods.length ? formatPrice(shippingMethods.find((method) => method.id === shippingMethodId)?.rate || 0, currency) : fallbackRate === null ? "Rate confirmed at checkout" : formatPrice(fallbackRate, currency)}` : "Digital editions and confirmed program enrollments are delivered to your customer library after verified payment."}</p>{convertedTotal !== null && <><div className="summary-total"><span>Paystack amount</span><strong>{formatPrice(convertedTotal, "NGN")}</strong></div><small>Converted at 1 USD = {formatPrice(usdToNgnRate!, "NGN")}. Final charge is in NGN.</small></>}</>}<small><Icon name="lock" size={14}/> Payment currency: {convertedTotal !== null ? "NGN" : currency}</small></aside></div></section>;
}
