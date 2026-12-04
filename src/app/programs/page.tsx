"use client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/products";
import { useCart } from "@/components/cart-context";

type Program = { slug: string; title: string; description: string | null; price: number | string; currency: string; format: string; cover_image_url: string | null };
const names: Record<string, string> = {
  "christian-family": "The Christian Family",
  "integral-wellness": "Good Habits for Integral Wellness",
  "striking-life-balance": "Striking Life Balance",
  "questions-and-answers": "Most Asked Questions and Answers",
  "christian-mentoring": "Christian Mentoring for Successful Life",
  "life-purpose-coaching": "Life Purpose Coaching",
};

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { add } = useCart();
  useEffect(() => {
    let active = true;
    apiFetch("/api/catalog").then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Programs could not be loaded.");
      if (active) setPrograms((data.products || []).filter((item: Program) => item.format === "program"));
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Programs could not be loaded."); });
    return () => { active = false; };
  }, []);
  const courses = useMemo(() => Object.entries(names).map(([key, title]) => ({
    key, title,
    product: programs.find((item) => item.slug === `${key}-usd`),
    description: programs.find((item) => item.slug === `${key}-usd`)?.description || "",
  })), [programs]);
  function addCourse(product: Program) {
    add(product.slug);
    setNotice(`${product.title} (${product.currency}) added to your cart.`);
  }

  return <>
    <section className="page-hero"><div className="container"><span className="eyebrow">INTEGRATED LEARNING PROGRAM</span><h1>Faith and wisdom<br/><em>for everyday life.</em></h1><p>Practical learning, mentoring and coaching for the questions and seasons that shape a life.</p></div></section>
    <section className="section-pad"><div className="container"><div className="program-grid">{courses.map((course) => <article className="program-card" key={course.key}>{course.product?.cover_image_url && <Image className="program-card-image" src={course.product.cover_image_url} alt="" width={720} height={420}/>}<div className="program-card-content"><span className="eyebrow">LEARNING PROGRAM</span><h2>{course.title}</h2><p>{course.description}</p>{course.product && <div className="program-prices"><button className="button button-dark" onClick={() => addCourse(course.product!)}>Enroll · {formatPrice(course.product.price, course.product.currency)}</button></div>}</div></article>)}</div>{!programs.length && !error && <p className="reader-empty">Loading programs from the bookstore…</p>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="program-notice" role="status">{notice} <Link href="/cart">View cart</Link></p>}</div></section>
    <section className="section-pad program-center"><div className="container"><div className="program-resources"><span className="eyebrow">VISIT AND RETREAT</span><h2>Rohoboth Christian Museum<br/><em>/ Retreat Center</em></h2><p className="lead">A place for rest, reflection and learning.</p><p>Contact us to ask about the facilities available, visiting hours, retreats and group visits.</p><Link className="button button-gold" href="/contact#schedule">Enquire about a visit</Link></div></div></section>
    <section className="section-pad"><div className="container program-resources"><span className="eyebrow">BOOK BY GERARDINE E. OBIEGBU-ACHORONYE</span><h2>The Pilgrim’s Journey</h2><p className="lead">Overcoming Spiritual Emptiness and Discovering God’s Plan</p><p>Explore the eBook and audio editions, with paperback and hardcover editions included when available in the bookstore catalogue.</p><Link href="/books" className="button button-dark">Explore book formats and prices</Link> <Link href="/about" className="text-link">Meet Gerardine</Link></div></section>
  </>;
}
