"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/components/cart-context";
import Icon from "@/components/icon";
import { bookstoreAuth } from "@/lib/auth-client";

const links = [["Books", "/books"], ["Learning programs", "/programs"], ["About the author", "/about"], ["My library", "/library"], ["FAQs", "/faq"], ["Book a call", "/contact"]];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const { count } = useCart();

  useEffect(() => {
    let mounted = true;
    bookstoreAuth.auth.getSession().then(({ data }) => {
      if (mounted) setUser(data.session ? { email: data.session.user.email, name: data.session.user.full_name || data.session.user.name || "Reader account" } : null);
    });
    const { data } = bookstoreAuth.auth.onAuthStateChange((_event, session) => {
      setUser(session ? { email: session.user.email, name: session.user.full_name || session.user.name || "Reader account" } : null);
      setProfileOpen(false);
    });
    return () => { mounted = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    setOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setProfileOpen(false); };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => { document.removeEventListener("mousedown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, []);

  async function signOut() {
    setProfileOpen(false);
    await bookstoreAuth.auth.signOut();
    router.push("/");
  }

  return <header className="site-header"><div className="nav-wrap">
    <Link href="/" className="brand" onClick={() => setOpen(false)}><Image className="brand-mark" src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore logo" width={42} height={42} priority/><span><b>GERARDINE E. O.</b><small>AUTHOR · THE PILGRIM’S JOURNEY</small></span></Link>
    <button className="menu-toggle" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} size={22}/></button>
    <nav className={open ? "main-nav open" : "main-nav"}>{links.map(([label, href]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}<Link className="nav-cart" href="/cart" onClick={() => setOpen(false)} aria-label={`Shopping cart with ${count} items`}><Icon name="cart" size={19}/><span>Cart</span>{count > 0 && <b className="cart-count">{count}</b>}</Link>
      {user ? <div className={`nav-profile${profileOpen ? " is-open" : ""}`} ref={profileRef} onMouseEnter={() => setProfileOpen(true)} onMouseLeave={() => setProfileOpen(false)}>
        <button className="nav-profile-trigger" type="button" aria-haspopup="menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}><span className="nav-profile-avatar">{user.name.slice(0, 1).toUpperCase()}</span><span className="nav-profile-label"><b>{user.name}</b><small>My account</small></span><span className="nav-profile-chevron" aria-hidden="true">⌄</span></button>
        {profileOpen && <div className="nav-profile-menu" role="menu"><div className="nav-profile-summary"><b>{user.name}</b><small>{user.email}</small></div><Link role="menuitem" href="/account/dashboard">Reader dashboard</Link><Link role="menuitem" href="/account/dashboard?section=orders">My orders</Link><Link role="menuitem" href="/library">Digital library</Link><Link role="menuitem" href="/account/dashboard?section=profile">Profile &amp; account</Link><button role="menuitem" type="button" onClick={signOut}>Sign out</button></div>}
      </div> : <Link className="nav-account-link" href="/account" onClick={() => setOpen(false)}><Icon name="user" size={17}/> Sign in</Link>}
    </nav>
  </div></header>;
}
