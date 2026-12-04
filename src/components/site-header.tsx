"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart-context";
import Icon from "@/components/icon";

const links = [["Books", "/books"], ["Learning programs", "/programs"], ["About the author", "/about"], ["My library", "/library"], ["FAQs", "/faq"], ["Book a call", "/contact"]];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  return <header className="site-header"><div className="nav-wrap">
    <Link href="/" className="brand" onClick={() => setOpen(false)}><Image className="brand-mark" src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore logo" width={42} height={42} priority/><span><b>GERARDINE E. O.</b><small>AUTHOR · THE PILGRIM’S JOURNEY</small></span></Link>
    <button className="menu-toggle" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} size={22}/></button>
    <nav className={open ? "main-nav open" : "main-nav"}>{links.map(([label, href]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}<Link className="nav-cart" href="/cart" onClick={() => setOpen(false)} aria-label={`Shopping cart with ${count} items`}><Icon name="cart" size={19}/><span>Cart</span>{count > 0 && <b className="cart-count">{count}</b>}</Link><Link className="nav-cta" href="/books" onClick={() => setOpen(false)}>Shop the book</Link></nav>
  </div></header>;
}
