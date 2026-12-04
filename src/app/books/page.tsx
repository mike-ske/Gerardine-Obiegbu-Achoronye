import type { Metadata } from "next";
import Link from "next/link";
import ProductCard from "@/components/product-card";
import { laravelGet } from "@/lib/laravel-server";

export const metadata: Metadata = { title: "Explore the editions" };
export const dynamic = "force-dynamic";

export default async function Books() {
  const { products: data } = await laravelGet<{ products: Array<{ id?: string; slug: string; title: string; format: string; price: number | string; currency: string; description: string | null; inventory_quantity: number | null }> }>("catalog");
  const products = (data || []).filter((product) => product.format !== "program").map((product) => ({
    ...product,
    currency: product.currency,
    format: product.format === "ebook" ? "eBook" : product.format === "audiobook" ? "Audiobook" : product.format,
    tag: product.format === "ebook" ? "Instant access" : product.format === "audiobook" ? "Audio edition" : "Printed edition",
    physical: product.format === "paperback" || product.format === "hardcover",
    description: product.description || "A book for your reading journey.",
  }));

  return <><section className="page-hero"><div className="container"><span className="eyebrow">THE COLLECTION</span><h1>Books for every<br/><em>reading journey.</em></h1><p>Explore the editions currently available from Gerardine Bookstore.</p></div></section><section className="section-pad"><div className="container"><div className="catalogue-top"><span>{products.length} editions available</span><Link href="/programs">Explore integrated learning programs →</Link></div><div className="product-grid">{products.map((product, index) => <ProductCard key={`${product.slug || product.id || product.title}-${index}`} product={product}/>)}</div>{!products.length && <p className="reader-empty">New editions will appear here when they are added to the catalogue.</p>}</div></section></>;
}
