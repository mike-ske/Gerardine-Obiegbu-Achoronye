"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatPrice } from "@/lib/products";
import { useCart } from "@/components/cart-context";
import Icon from "@/components/icon";

type Product = { slug: string; title: string; format: string; price: number | string; currency?: string; description: string; tag: string; physical: boolean; cover_image_url?: string | null };

export default function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const [stock, setStock] = useState<number | null>(null);
  const [checking, setChecking] = useState(product.physical);
  const [added, setAdded] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!product.physical) return;
    let active = true;
    fetch(`/api/catalog?slug=${encodeURIComponent(product.slug)}`).then((r) => r.ok ? r.json() : Promise.reject()).then((d) => { if (active) setStock(typeof d.inventoryQuantity === "number" ? d.inventoryQuantity : null); }).catch(() => { if (active) setStock(null); }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [product.slug, product.physical]);
  const unavailable = product.physical && !checking && stock !== null && stock < 1;
  function addItem() {
    add(product.slug);
    setAdded(true);
    setNotice("1 item added to your cart.");
    window.setTimeout(() => { setAdded(false); setNotice(""); }, 2600);
  }
  return <motion.article className="product-card" initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .12 }} transition={{ duration: .48, ease: "easeOut" }} whileHover={{ y: -6 }}>
    <Link href={`/books/${product.slug}`} className="product-image-link" aria-label={`View ${product.format} details`}><Image className="product-cover" src={product.cover_image_url || "/images/pilgrims-journey-cover.jpg"} unoptimized alt={`Cover of ${product.title}`} width={620} height={900}/></Link>
    <div className="product-card-body"><span className="eyebrow">{product.tag}</span><h3><Link href={`/books/${product.slug}`}>{product.title}</Link></h3><p className="product-format">{product.format}</p><p className="muted">{product.description}</p><div className="product-card-bottom"><strong>{formatPrice(Number(product.price), product.currency || "USD")}</strong><button className={added ? "add-cart-button is-added" : "add-cart-button"} disabled={checking || unavailable} onClick={addItem}><Icon name={added ? "check" : "cart"} size={16}/>{checking ? "Checking stock" : unavailable ? "Out of stock" : added ? "Added to cart" : "Add to cart"}</button></div>
      <AnimatePresence>{notice && <motion.p className="cart-added-notice" role="status" aria-live="polite" initial={{ opacity: 0, y: 8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: -6, height: 0 }}><Icon name="check" size={15}/>{notice} <Link href="/cart">View cart</Link></motion.p>}</AnimatePresence>
    </div>
  </motion.article>;
}
