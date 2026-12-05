"use client";
import { apiFetch } from "@/lib/api-client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { bookstoreAuth } from "@/lib/auth-client";
import { useCart } from "@/components/cart-context";
import Icon from "@/components/icon";

type Order = { id: string; order_number: string; status: string; total_amount: number; currency?: string; payment_amount?: number | string | null; payment_currency?: string | null; exchange_rate?: number | string | null; shipping_status: string; tracking_url?: string; tracking_number?: string; paystack_transaction_id?: string | null; flutterwave_transaction_id?: string | null; paid_at?: string | null; created_at: string; order_items?: { product_title: string; product_format: string; quantity: number }[] };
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
  { id: "settings", label: "Settings", group: "Account", description: "Manage sign-in security and account preferences." },
];

function readerMenuIcon(id: string) {
  const icons: Record<string, string> = { dashboard: "chart", books: "book", categories: "grid", authors: "user", publishers: "layers", orders: "package", wishlist: "check", cart: "cart", payments: "credit-card", downloads: "book", audiobooks: "headphones", addresses: "package", tracking: "truck", notifications: "bell", recent: "clock", support: "mail", profile: "user", settings: "settings" };
  return icons[id] || "book";
}

export default function CustomerDashboard() {
  const router = useRouter();
  const cart = useCart();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [active, setActive] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState("all");
  const [library, setLibrary] = useState<{ id: string; productId: string; title: string; format: string; accessType: string; available: boolean; signedUrl?: string }[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogRecords, setCatalogRecords] = useState<CatalogRecord[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [title, setTitle] = useState("");
  const [editingRecord, setEditingRecord] = useState<string | null>(null);
  const [address, setAddress] = useState({ phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "" });
  const [emailOrderUpdates, setEmailOrderUpdates] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const current = menus.find((item) => item.id === active) ?? menus[0];
  const totalSpent = useMemo(() => orders.filter((order) => order.status === "paid").reduce((sum, order) => sum + Number(order.total_amount || 0), 0), [orders]);

  const token = useCallback(async () => (await bookstoreAuth.auth.getSession()).data.session?.access_token ?? "", []);

  const load = useCallback(async (section: string, accessToken: string) => {
    setMessage("");
    if (section === "dashboard") {
      const [ordersResponse, libraryResponse] = await Promise.all([
        apiFetch("/api/account/orders", { headers: { Authorization: `Bearer ${accessToken}` } }),
        apiFetch("/api/account/library", { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      const [ordersData, libraryData] = await Promise.all([ordersResponse.json(), libraryResponse.json()]);
      if (!ordersResponse.ok) throw new Error(ordersData.error || "Unable to load your orders.");
      if (!libraryResponse.ok) throw new Error(libraryData.error || "Unable to load your library.");
      setOrders(ordersData.orders || []);
      setLibrary(libraryData.items || []);
    } else if (section === "notifications") {
      const [ordersResponse, recordsResponse] = await Promise.all([
        apiFetch("/api/account/orders", { headers: { Authorization: `Bearer ${accessToken}` } }),
        apiFetch("/api/account/records?module=notifications", { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      const [ordersData, recordsData] = await Promise.all([ordersResponse.json(), recordsResponse.json()]);
      if (!ordersResponse.ok || !recordsResponse.ok) throw new Error(ordersData.error || recordsData.error || "Could not load account alerts.");
      setOrders(ordersData.orders || []); setRecords(recordsData.records || []);
      const preferences = (recordsData.records || []).find((record: RecordItem) => record.title === "Notification preferences");
      if (preferences && typeof preferences.data?.emailOrderUpdates === "boolean") setEmailOrderUpdates(preferences.data.emailOrderUpdates);
    } else if (["orders", "payments", "tracking"].includes(section)) {
      const response = await apiFetch("/api/account/orders", { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load your orders.");
      setOrders(data.orders || []);
    } else if (["downloads", "audiobooks"].includes(section)) {
      const response = await apiFetch("/api/account/library", { headers: { Authorization: `Bearer ${accessToken}` } });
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
      const response = await apiFetch(`/api/account/records?module=${recordModule}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load this section.");
      setRecords(data.records || []);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    bookstoreAuth.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      if (!data.session) { router.replace("/account?next=/account/dashboard"); return; }
      setEmail(data.session.user.email || "");
      setName(data.session.user.user_metadata?.full_name || "");
      setPhone(data.session.user.phone || "");
      const requestedSection = new URLSearchParams(window.location.search).get("section");
      const startSection = menus.some((item) => item.id === requestedSection) ? requestedSection! : "dashboard";
      setActive(startSection);
      try { await load(startSection, data.session.access_token); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Your account could not be loaded."); }
      finally { if (mounted) setLoading(false); }
    });
    const { data: auth } = bookstoreAuth.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace("/account?next=/account/dashboard");
    });
    return () => { mounted = false; auth.subscription.unsubscribe(); };
  }, [load, router]);

  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      const { data } = await bookstoreAuth.auth.getSession();
      if (stopped || !data.session) return;
      try { await load(active, data.session.access_token); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Your reader space could not refresh."); }
    };
    const timer = window.setInterval(() => { void refresh(); }, 30000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [active, load]);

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
    setMobileMenuOpen(false);
    setActive(id);
    const nextUrl = id === "dashboard" ? "/account/dashboard" : `/account/dashboard?section=${encodeURIComponent(id)}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) router.push(nextUrl, { scroll: false });
    setRecords([]);
    setTitle(""); setEditingRecord(null); setAddress({ phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "" });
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
      const dataFields = active === "addresses" ? address : {};
      const response = await apiFetch("/api/account/records", { method: editingRecord ? "PATCH" : "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ module, title: title.trim(), data: dataFields, ...(editingRecord ? { id: editingRecord } : {}) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this item.");
      setTitle(""); setEditingRecord(null); setAddress({ phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "" }); await load(active, accessToken); setMessage(editingRecord ? "Your changes were saved." : "Saved to your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this item."); }
    finally { setBusy(false); }
  }
  async function saveWishlist(product: Product) {
    setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/account/records", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ module: "wishlist", title: product.title, data: { slug: product.slug } }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this book.");
      setActive("wishlist"); await load("wishlist", accessToken); setMessage("Book saved to your wishlist.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this book."); }
    finally { setBusy(false); }
  }
  async function saveNotificationPreferences() {
    setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/account/records", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ module: "notifications", title: "Notification preferences", data: { emailOrderUpdates } }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save alert preferences.");
      await load("notifications", accessToken); setMessage("Email notification preference saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save alert preferences."); }
    finally { setBusy(false); }
  }
  async function removeRecord(id: string) {
    setBusy(true);
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/account/records", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove this item.");
      setRecords((items) => items.filter((item) => item.id !== id)); setMessage("Removed from your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove this item."); }
    finally { setBusy(false); }
  }
  async function getDigitalAccess(item: (typeof library)[number]) {
    setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await apiFetch(`/api/library/${item.productId}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not open this digital purchase.");
      setLibrary((currentItems) => currentItems.map((entry) => entry.id === item.id ? { ...entry, signedUrl: data.url } : entry));
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not open this digital purchase."); }
    finally { setBusy(false); }
  }
  function editRecord(item: RecordItem) {
    setEditingRecord(item.id); setTitle(item.title);
    if (active === "addresses") setAddress({ phone: String(item.data?.phone || ""), line1: String(item.data?.line1 || ""), line2: String(item.data?.line2 || ""), city: String(item.data?.city || ""), state: String(item.data?.state || ""), postalCode: String(item.data?.postalCode || ""), country: String(item.data?.country || "") });
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const { error } = await bookstoreAuth.auth.updateUser({ data: { full_name: name.trim(), phone: phone.trim() } });
    if (error) setMessage(error.message); else setMessage("Your profile has been updated.");
    setBusy(false);
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    if (newPassword !== confirmPassword) { setMessage("The new password and confirmation do not match."); setBusy(false); return; }
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/auth/password", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ currentPassword, password: newPassword, password_confirmation: confirmPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || "Could not update your password.");
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); setMessage("Your password has been changed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update your password."); }
    finally { setBusy(false); }
  }
  async function signOut() { await bookstoreAuth.auth.signOut(); router.replace("/account"); }
  function toggleSidebarCollapsed() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try { window.localStorage.setItem("reader-sidebar-collapsed", String(next)); } catch { /* Keep this session usable when storage is unavailable. */ }
      return next;
    });
  }
  useEffect(() => {
    try { setSidebarCollapsed(window.localStorage.getItem("reader-sidebar-collapsed") === "true"); } catch { /* Use the full sidebar by default. */ }
  }, []);
  useEffect(() => {
    const syncSectionFromUrl = () => {
      const requested = new URLSearchParams(window.location.search).get("section") || "dashboard";
      if (!menus.some((item) => item.id === requested) || requested === active) return;
      setActive(requested);
      setMobileMenuOpen(false);
      setRecords([]);
      void token().then((accessToken) => accessToken ? load(requested, accessToken) : undefined).catch((error) => setMessage(error instanceof Error ? error.message : "This section could not be loaded."));
    };
    window.addEventListener("popstate", syncSectionFromUrl);
    return () => window.removeEventListener("popstate", syncSectionFromUrl);
  }, [active, load, token]);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileMenuOpen(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [mobileMenuOpen]);

  return <main className="reader-workspace">
    {mobileMenuOpen && <button type="button" className="reader-mobile-backdrop" aria-label="Close account menu" onClick={() => setMobileMenuOpen(false)} />}
    <aside id="reader-account-menu" className={`reader-sidebar${mobileMenuOpen ? " is-open" : ""}${sidebarCollapsed ? " is-collapsed" : ""}`}>
      <div className="reader-sidebar-head"><Link href="/" className="reader-brand" onClick={() => setMobileMenuOpen(false)}><Image src="/images/gerardine-dove-logo.jpeg" alt="" width={42} height={42}/><span><b>GERARDINE</b><small>READER SPACE</small></span></Link><button type="button" className="reader-sidebar-collapse-toggle" onClick={toggleSidebarCollapsed} aria-label={sidebarCollapsed ? "Expand account sidebar" : "Collapse account sidebar"} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}><Icon name={sidebarCollapsed ? "sidebar-open" : "sidebar-close"} size={18}/></button></div>
      <div className="reader-account"><span className="reader-avatar">{(name || email || "R").slice(0, 1).toUpperCase()}</span><span><b>{name || "Reader account"}</b><small>{email}</small></span></div>
      <nav className="reader-navigation" aria-label="Reader account sections">{(["Overview", "Discover", "My purchases", "My library", "Account"] as const).map((group) => <div className="reader-nav-group" key={group}><span className="reader-group-label">{group}</span>{menus.filter((item) => item.group === group).map((item) => <button type="button" key={item.id} title={sidebarCollapsed ? item.label : undefined} aria-label={item.label} data-tooltip={item.label} className={active === item.id ? "active" : ""} onClick={() => selectSection(item.id)}><Icon name={readerMenuIcon(item.id)} size={16}/><span>{item.label}</span></button>)}</div>)}</nav>
      <button className="reader-signout" type="button" onClick={signOut}><Icon name="logout" size={16}/><span>Sign out</span></button>
    </aside>
    <section className="reader-main">
      <header className="reader-topbar"><div className="reader-topbar-heading"><button type="button" className="reader-menu-toggle" aria-expanded={mobileMenuOpen} aria-controls="reader-account-menu" onClick={() => setMobileMenuOpen((open) => !open)}><Icon name={mobileMenuOpen ? "close" : "menu"} size={17}/><span>{mobileMenuOpen ? "Close menu" : "Account menu"}</span></button><span className="admin-top-eyebrow">GERARDINE BOOKSTORE</span><h1>{current.label}</h1></div><Link href="/books" className="button button-gold">Browse catalogue</Link></header>
      <p className="reader-description">{current.description}</p>
      {message && <p role="status" className="admin-feedback">{message}</p>}
      {loading ? <p className="reader-empty">Loading your reader space…</p> : active === "dashboard" ? <>
        <div className="reader-stat-grid"><article><small>Orders placed</small><strong>{orders.length}</strong><span>Keep your purchases together</span></article><article><small>Paid total</small><strong>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(totalSpent)}</strong><span>Verified paid orders</span></article><article><small>Digital library</small><strong>{library.length}</strong><span>Books ready to read or listen</span></article><article><small>Cart items</small><strong>{cart.count}</strong><span>Saved on this device</span></article></div>
        <div className="reader-panel-grid"><article className="reader-panel"><div className="reader-panel-heading"><div><span className="admin-top-eyebrow">PURCHASE HISTORY</span><h2>Recent orders</h2></div><button type="button" className="admin-text-button" onClick={() => selectSection("orders")}>View orders</button></div>{orders.slice(0, 5).map((order) => <div className="reader-list-row" key={order.id}><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleDateString()}</small></div><span className={`admin-status ${order.status}`}>{order.status}</span></div>)}{!orders.length && <p className="reader-empty">Your order history will appear here after your first purchase.</p>}</article><article className="reader-panel"><span className="admin-top-eyebrow">YOUR LIBRARY</span><h2>Digital books</h2>{library.slice(0, 5).map((item) => <div className="reader-list-row" key={item.id}><div><b>{item.title}</b><small>{item.format}</small></div><span className={item.available ? "reader-ready" : "reader-pending"}>{item.available ? "Ready" : "Preparing"}</span></div>)}{!library.length && <p className="reader-empty">Digital editions you purchase will be available here.</p>}<Link className="text-link" href="/books">Explore the catalogue →</Link></article></div>
      </> : active === "books" || active === "categories" || active === "authors" || active === "publishers" ? <article className="reader-panel"><h2>{current.label}</h2><p>{active === "books" ? "Browse active editions from the live bookstore catalogue." : `Explore ${current.label.toLowerCase()} currently listed by the bookstore.`}</p><div className="reader-catalogue">{active === "books" ? products.map((product) => <div className="reader-catalogue-item" key={product.id}><span className="admin-top-eyebrow">{product.format}</span><h3>{product.title}</h3><p>{product.description || "A book for your reading journey."}</p><div><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: product.currency || "USD" }).format(Number(product.price))}</b><Link href={`/books/${product.slug}`}>View book →</Link></div><button type="button" className="button button-ghost-dark" disabled={busy} onClick={() => saveWishlist(product)}>Save to wishlist</button></div>) : catalogRecords.map((record) => <div className="reader-catalogue-item" key={record.id}><span className="admin-top-eyebrow">{current.label}</span><h3>{record.title}</h3><p>{String(record.data?.description || "Discover related titles in the bookstore catalogue.")}</p><Link href="/books">Browse related books →</Link></div>)}{active === "books" && !products.length && <p className="reader-empty">There are no active titles in the catalogue yet.</p>}{active !== "books" && !catalogRecords.length && <p className="reader-empty">No {current.label.toLowerCase()} are listed yet.</p>}</div></article>
        : active === "cart" ? <article className="reader-panel"><h2>Items saved for checkout</h2>{cart.items.map((item) => <div className="reader-list-row" key={item.slug}><div><b>{item.slug.replaceAll("-", " ")}</b><small>Quantity: {item.quantity}</small></div><button className="button button-ghost-dark" onClick={() => cart.remove(item.slug)}>Remove</button></div>)}{!cart.items.length && <p className="reader-empty">Your cart is empty.</p>}<Link className="button button-gold" href="/cart">Continue to checkout</Link></article>
        : ["orders", "payments", "tracking"].includes(active) ? <article className="reader-panel"><div className="reader-panel-heading"><h2>{active === "payments" ? "Payment history" : active === "tracking" ? "Delivery progress" : "Order history"}</h2>{active === "orders" && <select value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)} aria-label="Filter orders by status"><option value="all">All orders</option>{Array.from(new Set(orders.map((order) => order.status))).map((status) => <option value={status} key={status}>{status}</option>)}</select>}</div>{orders.filter((order) => active !== "orders" || orderFilter === "all" || order.status === orderFilter).map((order) => <div className="reader-order" key={order.id}><div className="reader-panel-heading"><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleDateString()}</small></div><span className={`admin-status ${order.status}`}>{order.status}</span></div><p>{(order.order_items || []).map((item) => `${item.product_title} · ${item.product_format} × ${item.quantity}`).join(" · ") || "Order details"}</p><div className="reader-list-row"><span>{active === "tracking" ? `Delivery: ${order.shipping_status}` : "Order total"}</span><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: order.currency || "USD" }).format(Number(order.total_amount || 0))}</b></div>{active === "payments" && order.payment_currency && order.payment_amount !== null && order.payment_amount !== undefined && <div className="reader-list-row"><span>Paystack charge</span><b>{new Intl.NumberFormat(order.payment_currency === "NGN" ? "en-NG" : "en-US", { style: "currency", currency: order.payment_currency }).format(Number(order.payment_amount))}</b></div>}{active === "payments" && <div className="reader-list-row"><span>Transaction</span><b>{order.paystack_transaction_id || order.flutterwave_transaction_id || (order.status === "pending" ? "Awaiting payment" : "—")}</b></div>}{active === "payments" && order.paid_at && <small className="reader-payment-date">Paid {new Date(order.paid_at).toLocaleString()}</small>}{active === "tracking" && order.tracking_number && <p>Tracking number: {order.tracking_number}</p>}{order.tracking_url && <a className="text-link" href={order.tracking_url} target="_blank" rel="noreferrer">Track delivery →</a>}</div>)}{!orders.length && <p className="reader-empty">No orders have been placed on this account yet.</p>}</article>
        : ["downloads", "audiobooks"].includes(active) ? <article className="reader-panel"><h2>{current.label}</h2>{library.map((item) => <div className="reader-list-row reader-library-row" key={item.id}><div><b>{item.title}</b><small>{item.format}</small>{active === "audiobooks" && item.signedUrl && <audio controls preload="none" src={item.signedUrl}>Your browser does not support audio playback.</audio>}</div>{!item.available ? <span className="reader-pending">File not uploaded yet</span> : item.accessType === "audiobook" && item.signedUrl ? <span className="reader-ready">Ready to listen</span> : item.signedUrl ? <a className="text-link" href={item.signedUrl} target="_blank" rel="noreferrer">Open eBook →</a> : <button className="button button-ghost-dark" disabled={busy} onClick={() => getDigitalAccess(item)}>{busy ? "Preparing…" : active === "audiobooks" ? "Listen" : "Download / read"}</button>}</div>)}{!library.length && <p className="reader-empty">Purchases for this library will appear here.</p>}</article>
        : active === "notifications" ? <><article className="reader-panel"><div className="reader-panel-heading"><h2>Recent order alerts</h2></div>{orders.slice(0, 10).map((order) => <div className="reader-list-row" key={order.id}><div><b>{order.order_number}</b><small>{order.shipping_status === "not_required" ? `Payment ${order.status}` : `Payment ${order.status} · Delivery ${order.shipping_status}`}</small></div><span className={`admin-status ${order.status}`}>{order.status}</span></div>)}{!orders.length && <p className="reader-empty">Order and delivery alerts will appear here after a purchase.</p>}</article><article className="reader-panel"><h2>Notification preferences</h2><label className="reader-checkbox"><input type="checkbox" checked={emailOrderUpdates} onChange={(event) => setEmailOrderUpdates(event.target.checked)} /> Email me order and delivery updates</label><p>In-app order alerts remain available in this dashboard.</p><button className="button button-gold" disabled={busy} onClick={saveNotificationPreferences}>{busy ? "Saving…" : "Save preferences"}</button></article>{records.filter((record) => record.title !== "Notification preferences").map((record) => <article className="reader-panel" key={record.id}><div className="reader-list-row"><div><b>{record.title}</b><small>{String(record.data?.shippingStatus || "Account alert")}</small></div><button className="button button-ghost-dark" onClick={() => removeRecord(record.id)}>Dismiss</button></div>{typeof record.data?.trackingUrl === "string" && <a className="text-link" href={record.data.trackingUrl} target="_blank" rel="noreferrer">Track delivery →</a>}</article>)}</>
        : active === "profile" ? <><article className="reader-panel reader-account-panel"><div className="reader-panel-heading"><div><span className="admin-top-eyebrow">PERSONAL DETAILS</span><h2>Profile &amp; account</h2></div><span className="reader-avatar">{(name || email || "R").slice(0, 1).toUpperCase()}</span></div><p>Keep your reader information up to date. Your sign-in email is protected and cannot be changed here.</p><form className="reader-form reader-profile-form" onSubmit={saveProfile}><label>Full name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required autoComplete="name"/></label><label>Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} autoComplete="tel" placeholder="Add a contact number"/></label><label>Email address<input type="email" value={email} readOnly disabled/><small>Email address cannot be edited.</small></label><button className="button button-gold" disabled={busy}>{busy ? "Saving…" : "Save profile changes"}</button></form></article><article className="reader-panel"><span className="admin-top-eyebrow">ACCOUNT SECURITY</span><h2>Update your password</h2><p>Confirm your current password before choosing a new one.</p><form className="reader-form reader-password-form" onSubmit={changePassword}><label>Current password<input type="password" required minLength={8} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)}/></label><label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)}/><small>At least 8 characters, with letters and numbers.</small></label><label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)}/></label><button className="button button-gold" disabled={busy}>{busy ? "Updating…" : "Change password"}</button></form></article></>
        : active === "settings" ? <article className="reader-panel"><span className="admin-top-eyebrow">SIGN-IN &amp; SECURITY</span><h2>Change your password</h2><p>Use your current password to set a new secure password for this account.</p><form className="reader-form reader-password-form" onSubmit={changePassword}><label>Current password<input type="password" required minLength={8} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)}/></label><label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)}/><small>Use at least 8 characters, including letters and numbers.</small></label><label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)}/></label><button className="button button-gold" disabled={busy}>{busy ? "Updating…" : "Update password"}</button></form></article>
        : active === "support" ? <article className="reader-panel"><h2>How can we help?</h2><p>For help with an order, include your order number so the support team can locate it quickly.</p><Link className="button button-gold" href="/contact">Contact bookstore support</Link><Link className="text-link" href="/faq">Browse frequently asked questions →</Link></article>
        : <article className="reader-panel"><div className="reader-panel-heading"><div><span className="admin-top-eyebrow">ACCOUNT RECORDS</span><h2>{current.label}</h2></div></div><p>{current.description}</p>{current.recordModule && <form className="reader-form reader-record-form" onSubmit={addRecord}><label>{active === "addresses" ? "Address label" : active === "wishlist" ? "Book title" : "Preference or reminder"}<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder={active === "addresses" ? "Home delivery" : "Add a note"} maxLength={180} /></label>{active === "addresses" && <div className="reader-address-fields"><label>Phone<input value={address.phone} onChange={(event) => setAddress((value) => ({ ...value, phone: event.target.value }))} autoComplete="tel" /></label><label>Address line 1<input required value={address.line1} onChange={(event) => setAddress((value) => ({ ...value, line1: event.target.value }))} autoComplete="address-line1" /></label><label>Address line 2<input value={address.line2} onChange={(event) => setAddress((value) => ({ ...value, line2: event.target.value }))} autoComplete="address-line2" /></label><label>City<input required value={address.city} onChange={(event) => setAddress((value) => ({ ...value, city: event.target.value }))} autoComplete="address-level2" /></label><label>State / region<input value={address.state} onChange={(event) => setAddress((value) => ({ ...value, state: event.target.value }))} autoComplete="address-level1" /></label><label>Postal code<input value={address.postalCode} onChange={(event) => setAddress((value) => ({ ...value, postalCode: event.target.value }))} autoComplete="postal-code" /></label><label>Country<input required value={address.country} onChange={(event) => setAddress((value) => ({ ...value, country: event.target.value }))} autoComplete="country-name" /></label></div>}<button className="button button-gold" disabled={busy}>{busy ? "Saving…" : editingRecord ? "Save changes" : "Save"}</button>{editingRecord && <button type="button" className="button button-ghost-dark" onClick={() => { setEditingRecord(null); setTitle(""); setAddress({ phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "" }); }}>Cancel</button>}</form>}{records.map((item) => <div className="reader-list-row" key={item.id}><div><b>{item.title}</b><small>{active === "addresses" ? [item.data?.line1, item.data?.city, item.data?.state, item.data?.postalCode, item.data?.country].filter(Boolean).join(", ") : item.created_at ? new Date(item.created_at).toLocaleDateString() : "Saved to your account"}</small></div><div className="reader-record-actions">{typeof item.data?.slug === "string" && <Link className="button button-ghost-dark" href={`/books/${item.data.slug}`}>View book</Link>}<button className="button button-ghost-dark" disabled={busy} onClick={() => editRecord(item)}>Edit</button><button className="button button-ghost-dark" disabled={busy} onClick={() => removeRecord(item.id)}>Remove</button></div></div>)}{!records.length && <p className="reader-empty">Nothing saved here yet. Add a record above to keep it with your account.</p>}</article>}
    </section>
  </main>;
}
