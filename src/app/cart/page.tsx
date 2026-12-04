"use client";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/components/cart-context";
import { formatPrice } from "@/lib/products";
import Icon from "@/components/icon";

type Product = { slug: string; title: string; format: string; price: number | string; currency: string };

export default function CartPage() {
  const { items, setQuantity, remove } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiFetch("/api/catalog").then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your cart.");
      if (active) setProducts(data.products || []);
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load your cart."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const lines = useMemo(() => items.map((item) => ({ item, product: products.find((product) => product.slug === item.slug) })).filter((line): line is { item: typeof items[number]; product: Product } => Boolean(line.product)), [items, products]);
  const currencies = [...new Set(lines.map((line) => line.product.currency))];
  const currency = currencies[0] || "USD";
  const subtotal = currencies.length === 1 ? lines.reduce((sum, line) => sum + Number(line.product.price) * line.item.quantity, 0) : 0;

  if (loading) return <section className="section-pad"><div className="container narrow-panel"><p>Loading your cart…</p></div></section>;
  return <section className="section-pad"><div className="container cart-layout"><div><span className="eyebrow">YOUR SHOPPING BAG</span><h1 className="page-title">Your cart</h1><p className="muted">Review your editions before you continue to secure checkout.</p>{error && <p className="form-error" role="alert">{error}</p>}{lines.length === 0 ? <div className="empty-state"><Icon name="cart" size={34}/><h2>{items.length ? "Some cart items are no longer available" : "Your cart is waiting"}</h2><p>{items.length ? "Remove unavailable items or browse current editions." : "Choose an edition from our current catalogue to get started."}</p><Link className="button button-dark" href="/books">Explore the editions</Link></div> : <div className="cart-lines">{lines.map(({ item, product }) => <article className="cart-line" key={item.slug}><Image src="/images/pilgrims-journey-cover.jpg" alt={`${product.title} cover`} width={110} height={150}/><div className="cart-line-info"><span className="eyebrow">{product.format}</span><h2>{product.title}</h2><p>{formatPrice(Number(product.price), product.currency)}</p><div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => setQuantity(item.slug, item.quantity - 1)}><Icon name="minus"/></button><span>{item.quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(item.slug, item.quantity + 1)}><Icon name="plus"/></button></div></div><div className="cart-line-end"><strong>{formatPrice(Number(product.price) * item.quantity, product.currency)}</strong><button className="icon-button" onClick={() => remove(item.slug)} aria-label="Remove item"><Icon name="trash"/></button></div></article>)}</div>}</div>{lines.length > 0 && <aside className="order-summary"><h2>Order summary</h2>{currencies.length > 1 ? <p className="form-error" role="alert">Your cart has items in different currencies. Keep one currency in your cart to continue.</p> : <><div><span>Subtotal</span><strong>{formatPrice(subtotal, currency)}</strong></div><div><span>Shipping</span><span>Calculated at checkout</span></div><p>Physical editions require a delivery address. Shipping charges are shown before payment.</p><div className="summary-total"><span>Estimated total</span><strong>{formatPrice(subtotal, currency)}</strong></div></>}<Link aria-disabled={currencies.length > 1} className={`button button-gold button-full ${currencies.length > 1 ? "is-disabled" : ""}`} href={currencies.length > 1 ? "/cart" : "/checkout"}>Continue to checkout</Link><Link className="continue-shopping" href="/books">Continue shopping</Link><small><Icon name="lock" size={14}/> Secure payment via Flutterwave</small></aside>}</div></section>;
}
