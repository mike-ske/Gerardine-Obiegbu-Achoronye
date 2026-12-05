"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/products";

type Program = { slug: string; title: string; description: string | null; price: number | string; currency: string; format: string; cover_image_url: string | null };
type Course = { key: string; title: string; description: string; product: Program; image: string; label: string };
const coursesFallback: Course[] = [
  { key: "christian-family", title: "The Christian Family", description: "Explore faith, communication, parenting and shared values that can help build a supportive home. Reflect on everyday choices and develop practical ways to nurture stronger family relationships.", product: { slug: "christian-family-usd", title: "The Christian Family", description: "", price: 35, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1100&q=82", label: "FAITH AT HOME" },
  { key: "integral-wellness", title: "Good Habits for Integral Wellness", description: "Consider sustainable habits for spiritual, emotional and physical wellbeing. Learn to notice the routines that shape your days and make thoughtful choices around rest, health and personal growth.", product: { slug: "integral-wellness-usd", title: "Good Habits for Integral Wellness", description: "", price: 29, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1545389336-cf090694435e?auto=format&fit=crop&w=1100&q=82", label: "WELLNESS" },
  { key: "striking-life-balance", title: "Striking Life Balance", description: "Explore priorities, boundaries, time and energy as you balance professional responsibilities, self-health and family life. Build a more intentional approach that fits your season of life.", product: { slug: "striking-life-balance-usd", title: "Striking Life Balance", description: "", price: 29, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1100&q=82", label: "WORK · HEALTH · FAMILY" },
  { key: "questions-and-answers", title: "Most Asked Questions and Answers", description: "Make space for honest questions about faith, relationships, personal growth, hardship and purpose. Find thoughtful perspectives to support reflection and everyday decisions.", product: { slug: "questions-and-answers-usd", title: "Most Asked Questions and Answers", description: "", price: 19, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1100&q=82", label: "QUESTIONS & REFLECTION" },
  { key: "christian-mentoring", title: "Christian Mentoring for Successful Life", description: "Reflect on your goals, values and next steps through faith-centered guidance. Mentoring offers a supportive space for personal reflection, encouragement and accountability as you move forward.", product: { slug: "christian-mentoring-usd", title: "Christian Mentoring for Successful Life", description: "", price: 99, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1100&q=82", label: "MENTORSHIP" },
  { key: "life-purpose-coaching", title: "Life Purpose Coaching", description: "Explore your gifts, values and experiences, then connect them with meaningful goals. Coaching helps you reflect on possibilities and identify practical next steps toward a purposeful life.", product: { slug: "life-purpose-coaching-usd", title: "Life Purpose Coaching", description: "", price: 49, currency: "USD", format: "program", cover_image_url: null }, image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1100&q=82", label: "PURPOSE & DIRECTION" },
];

export default function ProgramsPage() {
  const [courses, setCourses] = useState<Course[]>(coursesFallback);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const [error, setError] = useState("");
  const [enrollingSlug, setEnrollingSlug] = useState("");
  const router = useRouter();
  useEffect(() => {
    let active = true;
    apiFetch("/api/catalog?format=program", {}, 8000).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Programs could not be loaded.");
      if (active) {
        const products = (data.products || []) as Program[];
        setCourses(coursesFallback.map((course) => {
          const product = products.find((item) => item.slug === course.product.slug);
          const hasDatabasePrice = product && product.price !== null && product.price !== undefined && String(product.price).trim() !== "" && Number.isFinite(Number(product.price)) && Number(product.price) >= 0;
          return product ? {
            ...course,
            product: { ...course.product, ...product, price: hasDatabasePrice ? product.price : course.product.price, currency: product.currency || course.product.currency },
            image: product.cover_image_url?.startsWith("https://images.unsplash.com/") ? product.cover_image_url : course.image,
            description: product.description || course.description,
          } : course;
        }));
        setError("");
      }
    }).catch(() => { if (active) setError("The catalog is taking longer than expected. Showing saved program details and prices."); })
      .finally(() => { if (active) setLoadingPrices(false); });
    return () => { active = false; };
  }, []);
  function enroll(product: Program) {
    if (enrollingSlug) return;
    setEnrollingSlug(product.slug);
    router.push(`/programs/enroll?course=${encodeURIComponent(product.slug)}`);
  }

  return <>
    <section className="page-hero program-hero"><div className="container program-hero-content"><span className="eyebrow">INTEGRATED LEARNING PROGRAM</span><h1>Faith and wisdom<br/><em>for everyday life.</em></h1><p>Practical learning, mentoring and coaching for the questions and seasons that shape a life.</p><div className="program-hero-stats"><span><b>06</b> learning paths</span><span><b>01</b> intentional journey</span></div></div></section>
    <section className="section-pad"><div className="container"><div className="program-section-heading"><div><span className="eyebrow">CHOOSE YOUR PATH</span><h2>Learning for the life<br/><em>you’re living.</em></h2></div><p>Grounded in faith. Connected to everyday life. Explore a program that meets you where you are.</p></div><div className="program-grid">{courses.map((course, index) => <article className="program-card" key={course.key}><div className="program-card-image" role="img" aria-label={`${course.title} program`} style={{ backgroundImage: `linear-gradient(180deg, rgba(8,31,51,.02) 35%, rgba(8,31,51,.56) 100%), url("${course.image}")` }}><span>{course.label}</span><i>0{index + 1}</i></div><div className="program-card-content"><span className="eyebrow">LEARNING PROGRAM</span><h2>{course.title}</h2><p>{course.description}</p><div className="program-card-bottom"><strong>{formatPrice(course.product.price, course.product.currency)}</strong><button className="button button-dark" onClick={() => enroll(course.product)} disabled={!!enrollingSlug} aria-busy={enrollingSlug === course.product.slug}>{enrollingSlug === course.product.slug ? "Opening enrollment…" : "Enroll now"}</button></div></div></article>)}</div>{enrollingSlug && <p className="program-status" role="status">Opening your enrollment form…</p>}{loadingPrices && <p className="program-status" role="status">Refreshing current program prices…</p>}{error && <p className="program-status" role="status">{error}</p>}</div></section>
    <section className="section-pad program-center"><div className="container program-feature-grid"><div className="program-feature-copy"><span className="eyebrow">VISIT AND RETREAT</span><h2>Rehoboth Christian Museum<br/><em>/ Retreat Center</em></h2><p className="lead">A place for rest, reflection and learning.</p><p>Ask about the facilities available, visiting hours, retreats and group visits. We’ll help you find the right next step for a personal or group visit.</p><Link className="button button-gold" href="/contact#schedule">Enquire about a visit</Link></div><div className="program-feature-photo retreat-photo" role="img" aria-label="A peaceful landscape for reflection and retreat"/></div></section>
    <section className="section-pad"><div className="container program-feature-grid book-feature-grid"><div className="program-feature-copy"><span className="eyebrow">BOOK BY GERARDINE E. OBIEGBU-ACHORONYE</span><h2>The Pilgrim’s Journey</h2><p className="lead">Overcoming Spiritual Emptiness and Discovering God’s Plan</p><p>Follow a heartfelt story of faith, dreams, signs and surrender. Explore the eBook and audio editions, with paperback and hardcover editions available in the bookstore.</p><div className="program-feature-actions"><Link href="/books" className="button button-dark">Explore book formats</Link><Link href="/about" className="text-link">Meet Gerardine</Link></div></div><div className="program-feature-photo book-feature-photo" role="img" aria-label="Books and reading materials arranged for a quiet reading moment"/></div></section>
  </>;
}
