import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BuyButton from "@/app/buy-button";
import { laravelGet } from "@/lib/laravel-server";
import { formatPrice } from "@/lib/products";

export const dynamic = "force-dynamic";

async function getProduct(slug: string) {
  try { return await laravelGet<{ slug: string; title: string; format: string; description: string | null; price: number | string; currency: string; cover_image_url: string | null; inventory_quantity: number | null }>(`books/${encodeURIComponent(slug)}`); }
  catch (error) { if (error instanceof Error && error.message.includes("404")) return null; throw error; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  const title = product ? `${product.title} — ${product.format}` : "Book edition";
  const description = product?.description || "Explore this edition from Gerardine Bookstore.";
  const image = product?.cover_image_url || "/images/gerardine-dove-logo.jpeg";
  return {
    title,
    description,
    openGraph: { title: `${title} | Gerardine Bookstore`, description, type: "book", images: [{ url: image, alt: `The Pilgrim’s Journey ${product?.format || "book"} edition` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function ProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const physical = product.format === "paperback" || product.format === "hardcover";
  const tag = product.format === "ebook" ? "Instant access" : product.format === "audiobook" ? "Audio edition" : "Printed edition";

  return <section className="section-pad"><div className="container"><div className="breadcrumbs"><Link href="/">Home</Link> / <Link href="/books">Books</Link> / {product.format}</div><div className="detail-grid"><div className="detail-art"><Image className="detail-cover" src={product.cover_image_url || "/images/pilgrims-journey-cover.jpg"} unoptimized alt={`Cover of ${product.title}`} width={620} height={900}/></div><div className="detail-copy"><span className="eyebrow">{tag}</span><h1>{product.title}</h1><p className="detail-format">{product.format} edition</p><p className="detail-price">{formatPrice(Number(product.price), product.currency)} <small>{product.currency}</small></p><p className="lead">{product.description || "A meaningful book for your reading journey."}</p>{product.format === "audiobook" && <div className="audiobook-preview"><p>Listen to a sample</p><audio controls preload="none" src="/audio/pilgrims-journey-sample.mp3">Your browser does not support audio playback.</audio></div>}<p className="muted">Choose your edition and complete your order through secure checkout.</p><div className="buy-panel"><BuyButton slug={product.slug} title={product.title} physical={physical}/></div><ul className="detail-points"><li>Secure checkout through Paystack hosted checkout</li><li>Order confirmation after server-side payment verification</li><li>{physical ? "Delivery address and shipping details collected at checkout" : "Digital library access after payment verification and file upload"}</li></ul></div></div></div></section>;
}
