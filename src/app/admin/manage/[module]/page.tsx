"use client";
import { apiFetch } from "@/lib/api-client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { bookstoreAuth } from "@/lib/auth-client";

type RecordItem = { id: string; title: string; status: string; data: Record<string, unknown> };
type Customer = { id: string; email: string; full_name: string; phone?: string; created_at: string; orders?: { id: string; status: string; total_amount: number }[] };
type ConsultationRequest = { id: string; name: string; email: string; subject: string; message: string; status: string; created_at: string };
const labels: Record<string, string> = { categories: "Categories & genres", authors: "Authors management", publishers: "Publishers management", discounts: "Discounts & promotions", notifications: "Notifications", pages: "Pages & content", settings: "Store settings", shipping_methods: "Shipping & delivery", profile: "Profile & account", customers: "Customers management", consultations: "Consultation requests" };
const modules = Object.keys(labels).filter((item) => item !== "customers" && item !== "profile" && item !== "consultations");

export default function AdminManagePage() {
  const params = useParams<{ module: string }>();
  const router = useRouter();
  const module = params.module;
  const [items, setItems] = useState<RecordItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRequest[]>([]);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [rate, setRate] = useState("0");
  const [status, setStatus] = useState("active");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("Loading records…");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  const token = useCallback(async () => (await bookstoreAuth.auth.getSession()).data.session?.access_token || "", []);
  const load = useCallback(async () => {
    const accessToken = await token();
    if (!accessToken) { router.replace("/admin/login"); return; }
    const isKnownModule = modules.includes(module) || module === "customers" || module === "profile" || module === "consultations";
    if (module === "profile") {
      const response = await apiFetch("/api/admin/session", { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error || "Admin access required."); router.replace("/admin/login"); setReady(true); return; }
      setTitle(data.fullName || "");
      setMessage("");
      setReady(true);
      return;
    }
    if (!isKnownModule) { setMessage("This management section is not available."); setReady(true); return; }
    const endpoint = module === "customers" ? "/api/admin/customers" : module === "consultations" ? "/api/admin/contact-requests" : `/api/admin/records?module=${encodeURIComponent(module)}`;
    const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${accessToken}` } });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Could not load records.");
      if (response.status === 401 || response.status === 403) router.replace("/admin/login");
    } else if (module === "customers") { setCustomers(data.customers || []); setMessage(""); }
    else if (module === "consultations") { setConsultations(data.requests || []); setMessage(""); }
    else { setItems(data.records || []); setMessage(""); }
    setReady(true);
  }, [module, router, token]);

  useEffect(() => {
    void load();
    const { data } = bookstoreAuth.auth.onAuthStateChange((_event, session) => { if (!session) router.replace("/admin/login"); });
    return () => data.subscription.unsubscribe();
  }, [load, router]);

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const recordData = module === "shipping_methods" ? { description: details, rate: Number(rate) } : details ? { description: details } : {};
      const body = { module, title, status, data: recordData };
      const response = await apiFetch("/api/admin/records", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(editing ? { ...body, id: editing } : body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this record.");
      setTitle(""); setDetails(""); setRate("0"); setStatus("active"); setEditing(null); await load(); setMessage(editing ? "Changes saved." : "Record created.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this record."); }
    finally { setBusy(false); }
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const { error } = await bookstoreAuth.auth.updateUser({ data: { full_name: title.trim() } });
    setMessage(error ? error.message : "Your administrator profile has been updated.");
    setBusy(false);
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/auth/password", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ currentPassword, password: newPassword, password_confirmation: confirmPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not change your password.");
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); setMessage(data.message);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not change your password."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this record?")) return;
    setBusy(true);
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/admin/records", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Delete failed.");
      setItems((current) => current.filter((item) => item.id !== id)); setMessage("Record deleted.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Delete failed."); }
    finally { setBusy(false); }
  }

  async function updateConsultationStatus(id: string, status: string) {
    setBusy(true); setMessage("");
    try {
      const accessToken = await token();
      const response = await apiFetch("/api/admin/contact-requests", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || "Could not update this request.");
      setConsultations((current) => current.map((item) => item.id === id ? { ...item, status } : item));
      setMessage("Consultation request updated.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update this request."); }
    finally { setBusy(false); }
  }

  return <main className="admin-manage-page"><div className="admin-manage-inner"><Link href="/admin" className="admin-text-button">← Back to dashboard</Link><span className="admin-top-eyebrow">BOOKSTORE OPERATIONS</span><h1 className="page-title">{labels[module] || "Management"}</h1><p className="lead">{module === "customers" ? "Review reader accounts and their order history." : `Maintain ${labels[module]?.toLowerCase() || "bookstore records"} with changes saved to the connected database.`}</p>{message && <p role="status" className="admin-feedback">{message}</p>}{!ready && <p>Loading…</p>}
    {module === "customers" ? <section className="admin-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Email</th><th>Phone</th><th>Orders</th><th>Customer since</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id}><td><b>{customer.full_name || "Reader"}</b></td><td>{customer.email}</td><td>{customer.phone || "—"}</td><td>{customer.orders?.length || 0}</td><td>{new Date(customer.created_at).toLocaleDateString()}</td></tr>)}{!customers.length && <tr><td colSpan={5}>No customer accounts yet.</td></tr>}</tbody></table></div></section> : module === "consultations" ? <section className="inventory-list">{consultations.map((item) => <article className="inventory-row consultation-admin-row" key={item.id}><div><h3>{item.name} · <a href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent("Your publishing consultation")}`}>{item.email}</a></h3><small>{new Date(item.created_at).toLocaleString()} · {item.status}</small><p className="consultation-message">{item.message}</p></div><label>Request status<select value={item.status} disabled={busy} onChange={(event) => void updateConsultationStatus(item.id, event.target.value)}><option value="received">Received</option><option value="contacted">Contacted</option><option value="scheduled">Scheduled</option><option value="completed">Completed</option></select></label></article>)}{!consultations.length && ready && <p className="muted">No publishing consultation requests have arrived yet.</p>}</section> : module === "profile" ? <><form className="admin-create-product" onSubmit={saveProfile}><h2>Administrator profile</h2><label>Display name<input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} /></label><button className="button button-gold" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button></form><form className="admin-create-product" onSubmit={changePassword}><h2>Change password</h2><label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={event=>setCurrentPassword(event.target.value)} required /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={event=>setNewPassword(event.target.value)} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)} required /></label><button className="button button-gold" disabled={busy}>{busy ? "Updating…" : "Change password"}</button></form></> : modules.includes(module) && <><form className="admin-create-product" onSubmit={save}><h2>{editing ? "Edit record" : `Add ${labels[module].toLowerCase()}`}</h2><label>Name / title<input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} /></label><label>Description / notes<textarea value={details} onChange={(event) => setDetails(event.target.value)} rows={3} /></label>{module === "shipping_methods" && <label>Shipping rate (USD)<input required type="number" min="0" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} /></label>}<label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Active</option><option value="draft">Draft</option><option value="pending">Pending review</option><option value="archived">Archived</option></select></label><button className="button button-gold" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create record"}</button>{editing && <button type="button" className="button button-ghost-dark" onClick={() => { setEditing(null); setTitle(""); setDetails(""); setRate("0"); }}>Cancel</button>}</form><div className="inventory-list">{items.map((item) => <article className="inventory-row" key={item.id}><div><h3>{item.title}{module === "shipping_methods" ? ` · $${Number(item.data?.rate || 0).toFixed(2)}` : ""}</h3><small>{String(item.data?.description || "No additional details")} · {item.status}</small></div><div className="inventory-actions"><button className="button button-dark" onClick={() => { setEditing(item.id); setTitle(item.title); setDetails(String(item.data?.description || "")); setRate(String(item.data?.rate || 0)); setStatus(item.status); }}>Edit</button><button className="button button-danger" disabled={busy} onClick={() => remove(item.id)}>Delete</button></div></article>)}{!items.length && ready && <p className="muted">No records yet. Add the first one above.</p>}</div></>}
    </div></main>;
}
