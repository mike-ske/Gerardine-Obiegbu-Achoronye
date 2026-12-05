"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/icon";
import { bookstoreAuth } from "@/lib/auth-client";

const sections = [
  { label: "Overview", href: "/admin", icon: "chart", group: "Workspace" },
  { label: "Books management", href: "/admin?section=books", icon: "book", group: "Catalogue" },
  { label: "Categories & genres", href: "/admin/manage/categories", icon: "grid", group: "Catalogue" },
  { label: "Authors", href: "/admin/manage/authors", icon: "user", group: "Catalogue" },
  { label: "Publishers", href: "/admin/manage/publishers", icon: "layers", group: "Catalogue" },
  { label: "Inventory", href: "/admin?section=inventory", icon: "layers", group: "Operations" },
  { label: "Orders", href: "/admin?section=orders", icon: "package", group: "Operations" },
  { label: "Customers", href: "/admin/manage/customers", icon: "user", group: "Operations" },
  { label: "Consultation requests", href: "/admin/manage/consultations", icon: "mail", group: "Operations" },
  { label: "Payments & transactions", href: "/admin?section=payments", icon: "credit-card", group: "Operations" },
  { label: "Shipping & delivery", href: "/admin/manage/shipping_methods", icon: "truck", group: "Operations" },
  { label: "Discounts & promotions", href: "/admin/manage/discounts", icon: "tag", group: "Store" },
  { label: "eBooks", href: "/admin?section=ebooks", icon: "book", group: "Store" },
  { label: "Audiobooks", href: "/admin?section=audiobooks", icon: "headphones", group: "Store" },
  { label: "Reports & analytics", href: "/admin?section=reports", icon: "chart", group: "Store" },
  { label: "Notifications", href: "/admin/manage/notifications", icon: "bell", group: "Store" },
  { label: "Pages & content", href: "/admin/manage/pages", icon: "file", group: "Store" },
  { label: "Profile & account", href: "/admin/manage/profile", icon: "user", group: "Account" },
  { label: "Settings", href: "/admin/manage/settings", icon: "settings", group: "Account" },
];
const groups = ["Workspace", "Catalogue", "Operations", "Store", "Account"];

export default function AdminSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    bookstoreAuth.auth.getSession().then(({ data }) => setEmail(data.session?.user.email || "Administrator"));
  }, []);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("admin-sidebar-collapsed") === "true");
    } catch {
      // Keep the expanded sidebar if browser storage is unavailable.
    }
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  async function signOut() {
    try { await bookstoreAuth.auth.signOut(); }
    finally { router.replace("/admin/login"); }
  }

  function isActive(href: string) {
    const [path, query] = href.split("?");
    if (pathname !== path) return false;
    if (!query) return pathname !== "/admin" || !searchParams.get("section");
    return searchParams.get("section") === new URLSearchParams(query).get("section");
  }

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try { window.localStorage.setItem("admin-sidebar-collapsed", String(next)); } catch { /* Current-session toggle still works. */ }
      return next;
    });
  }

  return <><aside className={`admin-sidebar${mobileOpen ? " is-open" : ""}${collapsed ? " is-collapsed" : ""}`}>
    <div className="admin-sidebar-head">
      <Link href="/admin" className="admin-brand" onClick={() => setMobileOpen(false)}><Image src="/images/gerardine-dove-logo.jpeg" alt="" width={42} height={42}/><span><b>GERARDINE</b><small>BOOKSTORE ADMIN</small></span></Link>
      <button className="admin-sidebar-collapse-toggle" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapsed}><Icon name={collapsed ? "sidebar-open" : "sidebar-close"} size={18}/></button>
      <button className="admin-mobile-menu-toggle" type="button" aria-label={mobileOpen ? "Close management menu" : "Open management menu"} aria-controls="admin-management-menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}><Icon name="menu" size={18}/><span>Menu</span></button>
    </div>
    {mobileOpen && <button type="button" className="admin-mobile-backdrop" aria-label="Close management menu" onClick={() => setMobileOpen(false)} />}
    <nav id="admin-management-menu" className="admin-module-links" aria-label="Admin sections"><div className="admin-mobile-drawer-head"><div><span>BOOKSTORE ADMIN</span><b>Management menu</b></div><button type="button" className="admin-mobile-drawer-close" aria-label="Close management menu" onClick={() => setMobileOpen(false)}><Icon name="close" size={19}/></button></div>{groups.map((group) => <div className="admin-nav-group" key={group}><span className="admin-side-label">{group}</span>{sections.filter((item) => item.group === group).map((item) => <Link href={item.href} key={item.label} data-tooltip={item.label} className={isActive(item.href) ? "active" : ""} aria-label={item.label} aria-current={isActive(item.href) ? "page" : undefined} onClick={() => setMobileOpen(false)}><Icon name={item.icon} size={16}/><span>{item.label}</span></Link>)}</div>)}</nav>
    <div className="admin-sidebar-bottom"><span>Signed in as {email || "administrator"}</span><small>Administrator access is protected.</small><button type="button" className="admin-signout" aria-label="Sign out" title="Sign out" onClick={signOut}><Icon name="logout" size={16}/><span>Sign out</span></button></div>
  </aside></>;
}
