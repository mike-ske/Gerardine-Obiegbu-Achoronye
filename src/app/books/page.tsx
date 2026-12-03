import type { Metadata } from "next";
import ProductCard from "@/components/product-card";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const metadata: Metadata = { title: "Explore the editions" };
export const dynamic = "force-dynamic";

export default async function Books() {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("slug,title,format,price,description,inventory_quantity,is_active")
    .eq("is_active", true)
    .order("title");

  if (error) throw new Error("The bookstore catalogue could not be loaded.");
  const products = (data || []).map((product) => ({
    ...product,
    format: product.format === "ebook" ? "eBook" : product.format === "audiobook" ? "Audiobook" : product.format,
    tag: product.format === "ebook" ? "Instant access" : product.format === "audiobook" ? "Audio edition" : "Printed edition",
    physical: product.format === "paperback" || product.format === "hardcover",
    description: product.description || "A book for your reading journey.",
  }));

  return <><section className="page-hero"><div className="container"><span className="eyebrow">THE COLLECTION</span><h1>Books for every<br/><em>reading journey.</em></h1><p>Explore the editions currently available from Gerardine Bookstore.</p></div></section><section className="section-pad"><div className="container"><div className="catalogue-top"><span>{products.length} editions available</span><span>All prices shown in USD</span></div><div className="product-grid">{products.map((product) => <ProductCard key={product.slug} product={product}/>)}</div>{!products.length && <p className="reader-empty">New editions will appear here when they are added to the catalogue.</p>}</div></section></>;
}
