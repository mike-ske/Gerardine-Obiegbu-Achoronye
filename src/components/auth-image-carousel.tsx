"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const slides = [
  { src: "https://images.unsplash.com/photo-1758876201402-de4c198271c8?auto=format&fit=crop&w=1600&q=85", alt: "A woman reading a book at home", eyebrow: "A READER’S SPACE", title: "Stories shaped by faith and purpose." },
  { src: "https://images.unsplash.com/photo-1468273519810-d3fe4c125cdb?auto=format&fit=crop&w=1600&q=85", alt: "Books arranged on library shelves", eyebrow: "THE PILGRIM’S JOURNEY", title: "A thoughtful companion for your journey." },
  { src: "https://images.unsplash.com/photo-1581832097375-e95cc1fcb3d9?auto=format&fit=crop&w=1600&q=85", alt: "A reader relaxing with a book", eyebrow: "GERARDINE BOOKSTORE", title: "Make room for a quiet moment of reading." },
];

export default function AuthImageCarousel() {
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 5200);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const slide = slides[active];
  return <aside className="secure-auth-visual auth-carousel" aria-roledescription="carousel" aria-label="Gerardine Bookstore highlights">
    <AnimatePresence mode="wait">
      <motion.div className="auth-carousel-slide" key={slide.src} initial={{ opacity: 0, scale: 1.025 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.65 }}>
        <Image src={slide.src} alt={slide.alt} fill priority={active === 0} sizes="(max-width: 760px) 100vw, 50vw" />
        <div className="secure-auth-visual-copy"><span>{slide.eyebrow}</span><h2>{slide.title}</h2><p>Faith, wisdom and stories to carry into everyday life.</p></div>
      </motion.div>
    </AnimatePresence>
    <div className="auth-carousel-dots" aria-label="Choose a slide">{slides.map((item, index) => <button key={item.src} type="button" aria-label={`Show slide ${index + 1}: ${item.eyebrow}`} aria-current={active === index} onClick={() => setActive(index)} />)}</div>
  </aside>;
}
