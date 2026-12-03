"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useCart } from "@/components/cart-context";

type Order = { id: string; order_number: string; status: string; total_amount: number; shipping_status: string; tracking_url?: string; created_at: string; order_items?: { product_title: string; product_format: string; quantity: number }[] };
type RecordItem = { id: string; title: string; data: Record<string, unknown>; created_at?: string };
type Product = { id: string; slug: string; title: string; format: string; description: string; price: number; currency: string; cover_image_url?: string | null };
type CatalogRecord = { id: string; title: string; data: Record<string, unknown> };
type MenuItem = { id: string; label: string; group: string; description: string; recordModule?: string };

const menus: MenuItem[] = [
  { id: "dashboard", label: "Dashboard", group: "Overview", description: "Your recent orders, digital library and saved books." },
  { id: "books", label: "Browse Books", group: "Discover", description: "Explore the books available from Gerardine Bookstore." },
  { id: "categories", label: "Categories", group: "Discover", description: "Find a book by subject, theme or reading interest." },
  { id: "authors", label: "Authors", group: "Discover", description: "Browse the authors represented in the catalogue." },
  { id: "publishers", label: "Publishers", group: "Discover", description: "Explore books from our publishing partners." },
  { id: "orders", label: "My Orders", group: "My purchases", description: "Review order status, items and delivery progress." },
  { id: "wishlist", label: "My Wishlist", group: "My purchases", description: "Keep a personal list of books you want to read.", recordModule: "wishlist" },
  { id: "cart", label: "My Cart", group: "My purchases", description: "Review items saved for checkout." },
  { id: "payments", label: "My Payments", group: "My purchases", description: "See payment status alongside each order." },
  { id: "downloads", label: "My Downloads", group: "My library", description: "Open digital books included with your completed orders." },
  { id: "audiobooks", label: "My Audiobooks", group: "My library", description: "Find audio editions available in your library." },
  { id: "addresses", label: "My Addresses", group: "Account", description: "Save delivery addresses for future orders.", recordModule: "addresses" },
  { id: "tracking", label: "Track Orders", group: "My purchases", description: "Follow fulfilment updates for physical orders." },
  { id: "notifications", label: "Notifications", group: "Account", description: "Manage account notices and order reminders.", recordModule: "notifications" },
  { id: "recent", label: "Recently Viewed", group: "Discover", description: "Save books you have recently been considering.", recordModule: "recently_viewed" },
  { id: "support", label: "Help & Support", group: "Account", description: "Contact our team if you need help with an order." },
  { id: "profile", label: "Profile & Account", group: "Account", description: "Update the name shown on your reader account." },
  { id: "settings", label: "Settings", group: "Account", description: "Manage your account preferences.", recordModule: "preferences" },
];

export default function CustomerDashboard() {
  const router = useRouter();
  const cart = useCart();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [active, setActive] = useState("dashboard");
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState("all");
  const [library, setLibrary] = useState<{ id: string; title: string; format: string; available: boolean }[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogRecords, setCatalogRecords] = useState<CatalogRecord[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const current = menus.find((item) => item.id === active) ?? menus[0];
  const totalSpent = useMemo(() => orders.filter((order) => order.status === "paid").reduce((sum, order) => sum + Number(order.total_amount || 0), 0), [orders]);

  const token = useCallback(async () => (await supabaseBrowser.auth.getSession()).data.session?.access_token ?? "", []);

  const load = useCallback(async (section: string, accessToken: string) => {
    setMessage("");
    if (section === "dashboard") {
      const [ordersResponse, libraryResponse] = await Promise.all([
        fetch("/api/account/orders", { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch("/api/account/library", { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      const [ordersData, libraryData] = await Promise.all([ordersResponse.json(), libraryResponse.json()]);
      if (!ordersResponse.ok) throw new Error(ordersData.error || "Unable to load your orders.");
      if (!libraryResponse.ok) throw new Error(libraryData.error || "Unable to load your library.");
      setOrders(ordersData.orders || []);
      setLibrary(libraryData.items || []);
    } else if (["orders", "payments", "tracking"].includes(section)) {
      const response = await fetch("/api/account/orders", { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load your orders.");
      setOrders(data.orders || []);
    } else if (["downloads", "audiobooks"].includes(section)) {
      const response = await fetch("/api/account/library", { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load your library.");
      const items = data.items || [];
      setLibrary(section === "audiobooks" ? items.filter((item: { format: string; accessType?: string }) => item.format === "audiobook" || item.accessType === "audiobook") : items.filter((item: { format: string }) => item.format !== "audiobook"));
    } else if (["books", "categories", "authors", "publishers"].includes(section)) {
      const response = await fetch(section === "books" ? "/api/catalog" : `/api/catalog?section=${section}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load the catalogue.");
      if (section === "books") setProducts(data.products || []);
      else setCatalogRecords(data.records || []);
    } else if (menus.find((item) => item.id === section)?.recordModule) {
      const recordModule = menus.find((item) => item.id === section)!.recordModule;
      const response = await fetch(`/api/account/records?module=${recordModule}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load this section.");
      setRecords(data.records || []);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabaseBrowser.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      if (!data.session) { router.replace("/account"); return; }
      setEmail(data.session.user.email || "");
      setName(data.session.user.user_metadata?.full_name || "");
      try { await load("dashboard", data.session.access_token); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Your account could not be loaded."); }
      finally { if (mounted) setLoading(false); }
    });
    const { data: auth } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace("/account");
    });
    return () => { mounted = false; auth.subscription.unsubscribe(); };
  }, [load, router]);

  useEffect(() => {
    if (active !== "dashboard") return;
    const refresh = window.setInterval(async () => {
      const accessToken = await token();
      if (accessToken) {
        try { await load("dashboard", accessToken); }
        catch (error) { setMessage(error instanceof Error ? error.message : "Your reader space could not refresh."); }
      }
    }, 30000);
    return () => window.clearInterval(refresh);
  }, [active, load, token]);

  async function selectSection(id: string) {
    setActive(id);
    setRecords([]);
    const accessToken = await token();
    if (!accessToken) { router.replace("/account"); return; }
    try { await load(id, accessToken); setMessage(""); }
    catch (error) { setMessage(error instanceof Error ? error.message : "This section could not be loaded."); }
  }
  async function addRecord(event: React.FormEvent) {
    event.preventDefault();
    const module = current.recordModule;
    if (!module || !title.trim()) return;
    setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await fetch("/api/account/records", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ module, title: title.trim(), data: {} }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this item.");
      setTitle(""); await load(active, accessToken); setMessage("Saved to your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this item."); }
    finally { setBusy(false); }
  }
  async function removeRecord(id: string) {
    setBusy(true);
    try {
      const accessToken = await token();
      const response = await fetch("/api/account/records", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove this item.");
      setRecords((items) => items.filter((item) => item.id !== id)); setMessage("Removed from your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove this item."); }
    finally { setBusy(false); }
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const { error } = await supabaseBrowser.auth.updateUser({ data: { full_name: name.trim() } });
    if (error) setMessage(error.message); else setMessage("Your profile has been updated.");
    setBusy(false);
  }
  async function signOut() { await supabaseBrowser.auth.signOut(); router.replace("/account"); }

  return <main className="reader-workspace">
    <aside className="reader-sidebar">
      <Link href="/" className="reader-brand"><span className="reader-brand-mark">G.</span><span><b>GERARDINE</b><small>READER SPACE</small></span></Link>
      <div className="reader-account"><span className="reader-avatar">{(name || email || "R").slice(0, 1).toUpperCase()}</span><span><b>{name || "Reader account"}</b><small>{email}</small></span></div>
      {(["Overview", "Discover", "My purchases", "My library", "Account"] as const).map((group) => <div className="reader-nav-group" key={group}><span className="reader-group-label">{group}</span>{menus.filter((item) => item.group === group).map((item) => <button type="button" key={item.id} className={active === item.id ? "active" : ""} onClick={() => selectSection(item.id)}>{item.label}</button>)}</div>)}
      <button className="reader-signout" type="button" onClick={signOut}>Sign out</button>
    </aside>
    <section className="reader-main">
      <header className="reader-topbar"><div><span className="admin-top-eyebrow">GERARDINE BOOKSTORE</span><h1>{current.label}</h1></div><Link href="/books" className="button button-gold">Browse catalogue</Link></header>
      <p className="reader-description">{current.description}</p>
      {message && <p role="status" className="admin-feedback">{message}</p>}
      {loading ? <p className="reader-empty">Loading your reader space…</p> : active === "dashboard" ? <>
        <div className="reader-stat-grid"><article><small>Orders placed</small><strong>{orders.length}</strong><span>Keep your purchases together</span></article><article><small>Paid total</small><strong>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(totalSpent)}</strong><span>Verified paid orders</span></article><article><small>Digital library</small><strong>{library.length}</strong><span>Books ready to read or listen</span></article><article><small>Cart items</small><strong>{cart.count}</strong><span>Saved on this device</span></article></div>
        <div className="reader-panel-grid"><article className="reader-panel"><div className="reader-panel-heading"><div><span className="admin-top-eyebrow">PURCHASE HISTORY</span><h2>Recent orders</h2></div><button type="button" className="admin-text-button" onClick={() => selectSection("orders")}>View orders</button></div>{orders.slice(0, 5).map((order) => <div className="reader-list-row" key={order.id}><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleDateString()}</small></div><span className={`admin-status ${order.status}`}>{order.status}</span></div>)}{!orders.length && <p className="reader-empty">Your order history will appear here after your first purchase.</p>}</article><article className="reader-panel"><span className="admin-top-eyebrow">YOUR LIBRARY</span><h2>Digital books</h2>{library.slice(0, 5).map((item) => <div className="reader-list-row" key={item.id}><div><b>{item.title}</b><small>{item.format}</small></div><span className={item.available ? "reader-ready" : "reader-pending"}>{item.available ? "Ready" : "Preparing"}</span></div>)}{!library.length && <p className="reader-empty">Digital editions you purchase will be available here.</p>}<Link className="text-link" href="/books">Explore the catalogue →</Link></article></div>
      </> : active === "books" || active === "categories" || active === "authors" || active === "publishers" ? <article className="reader-panel"><h2>{current.label}</h2><p>{active === "books" ? "Browse active editions from the live bookstore catalogue." : `Explore ${current.label.toLowerCase()} currently listed by the bookstore.`}</p><div className="reader-catalogue">{active === "books" ? products.map((product) => <div className="reader-catalogue-item" key={product.id}><span className="admin-top-eyebrow">{product.format}</span><h3>{product.title}</h3><p>{product.description || "A book for your reading journey."}</p><div><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: product.currency || "USD" }).format(Number(product.price))}</b><Link href={`/books/${product.slug}`}>View book →</Link></div></div>) : catalogRecords.map((record) => <div className="reader-catalogue-item" key={record.id}><span className="admin-top-eyebrow">{current.label}</span><h3>{record.title}</h3><p>{String(record.data?.description || "Discover related titles in the bookstore catalogue.")}</p><Link href="/books">Browse related books →</Link></div>)}{active === "books" && !products.length && <p className="reader-empty">There are no active titles in the catalogue yet.</p>}{active !== "books" && !catalogRecords.length && <p className="reader-empty">No {current.label.toLowerCase()} are listed yet.</p>}</div></article>
        : active === "cart" ? <article className="reader-panel"><h2>Items saved for checkout</h2>{cart.items.map((item) => <div className="reader-list-row" key={item.slug}><div><b>{item.slug.replaceAll("-", " ")}</b><small>Quantity: {item.quantity}</small></div><button className="button button-ghost-dark" onClick={() => cart.remove(item.slug)}>Remove</button></div>)}{!cart.items.length && <p className="reader-empty">Your cart is empty.</p>}<Link className="button button-gold" href="/cart">Continue to checkout</Link></article>
        : ["orders", "payments", "tracking"].includes(active) ? <article className="reader-panel"><div className="reader-panel-heading"><h2>{active === "payments" ? "Payment history" : active === "tracking" ? "Delivery progress" : "Order history"}</h2>{active === "orders" && <select value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)} aria-label="Filter orders by status"><option value="all">All orders</option>{Array.from(new Set(orders.map((order) => order.status))).map((status) => <option value={status} key={status}>{status}</option>)}</select>}</div>{orders.filter((order) => active !== "orders" || orderFilter === "all" || order.status === orderFilter).map((order) => <div className="reader-order" key={order.id}><div className="reader-panel-heading"><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleDateString()}</small></div><span className={`admin-status ${order.status}`}>{order.status}</span></div><p>{(order.order_items || []).map((item) => `${item.product_title} · ${item.product_format} × ${item.quantity}`).join(" · ") || "Order details"}</p><div className="reader-list-row"><span>{active === "tracking" ? `Delivery: ${order.shipping_status}` : "Order total"}</span><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(order.total_amount || 0))}</b></div>{order.tracking_url && <a className="text-link" href={order.tracking_url} target="_blank" rel="noreferrer">Track delivery →</a>}</div>)}{!orders.length && <p className="reader-empty">No orders have been placed on this account yet.</p>}</article>
        : ["downloads", "audiobooks"].includes(active) ? <article className="reader-panel"><h2>{current.label}</h2>{library.map((item) => <div className="reader-list-row" key={item.id}><div><b>{item.title}</b><small>{item.format}</small></div><span className={item.available ? "reader-ready" : "reader-pending"}>{item.available ? "Available" : "Pending file"}</span></div>)}{!library.length && <p className="reader-empty">Purchases for this library will appear here.</p>}</article>
        : active === "profile" ? <article className="reader-panel"><h2>Reader profile</h2><p>{email}</p><form className="reader-form" onSubmit={saveProfile}><label>Display name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><button className="button button-gold" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button></form></article>
        : active === "support" ? <article className="reader-panel"><h2>How can we help?</h2><p>For help with an order, include your order number so the support team can locate it quickly.</p><Link className="button button-gold" href="/contact">Contact bookstore support</Link><Link className="text-link" href="/faq">Browse frequently asked questions →</Link></article>
        : <article className="reader-panel"><div className="reader-panel-heading"><div><span className="admin-top-eyebrow">ACCOUNT RECORDS</span><h2>{current.label}</h2></div></div><p>{current.description}</p>{current.recordModule && <form className="reader-form" onSubmit={addRecord}><label>{active === "addresses" ? "Address label" : active === "wishlist" ? "Book title" : "Preference or reminder"}<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder={active === "addresses" ? "Home delivery" : "Add a note"} maxLength={180} /></label><button className="button button-gold" disabled={busy}>{busy ? "Saving…" : "Save"}</button></form>}{records.map((item) => <div className="reader-list-row" key={item.id}><div><b>{item.title}</b><small>{item.created_at ? new Date(item.created_at).toLocaleDateString() : "Saved to your account"}</small></div><button className="button button-ghost-dark" disabled={busy} onClick={() => removeRecord(item.id)}>Remove</button></div>)}{!records.length && <p className="reader-empty">Nothing saved here yet. Add a record above to keep it with your account.</p>}</article>}
    </section>
  </main>;
}
