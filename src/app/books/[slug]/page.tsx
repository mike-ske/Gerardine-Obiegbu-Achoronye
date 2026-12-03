import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BuyButton from "@/app/buy-button";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { formatPrice } from "@/lib/products";

export const dynamic = "force-dynamic";

async function getProduct(slug: string) {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("slug,title,format,description,price,cover_image_url,inventory_quantity,is_active")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error("The product could not be loaded.");
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return { title: product ? `${product.title} — ${product.format}` : "Book edition", description: product?.description || "Explore this edition from Gerardine Bookstore." };
}

export default async function ProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const physical = product.format === "paperback" || product.format === "hardcover";
  const tag = product.format === "ebook" ? "Instant access" : product.format === "audiobook" ? "Audio edition" : "Printed edition";

  return <section className="section-pad"><div className="container"><div className="breadcrumbs"><Link href="/">Home</Link> / <Link href="/books">Books</Link> / {product.format}</div><div className="detail-grid"><div className="detail-art"><Image className="detail-cover" src="/images/pilgrims-journey-cover.jpg" alt={`Cover of ${product.title}`} width={620} height={900}/></div><div className="detail-copy"><span className="eyebrow">{tag}</span><h1>{product.title}</h1><p className="detail-format">{product.format} edition</p><p className="detail-price">{formatPrice(Number(product.price))} <small>USD</small></p><p className="lead">{product.description || "A meaningful book for your reading journey."}</p><p className="muted">Choose your edition and complete your order through secure checkout.</p><div className="buy-panel"><BuyButton slug={product.slug} title={product.title} physical={physical}/></div><ul className="detail-points"><li>Secure checkout through Flutterwave when merchant credentials are active</li><li>Order confirmation after server-side payment verification</li><li>{physical ? "Delivery address and shipping details collected at checkout" : "Digital library access after payment verification and file upload"}</li></ul></div></div></div></section>;
}
