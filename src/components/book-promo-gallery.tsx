"use client";

import Image from "next/image";
import FadeIn from "@/components/fade-in";

const promos = [
  { src: "/images/campaign/author-book-banner.jpeg", alt: "The Pilgrim’s Journey new-release book promotion" },
  { src: "/images/campaign/book-poster.jpeg", alt: "The Pilgrim’s Journey book poster" },
  { src: "/images/campaign/heart-of-journey.jpeg", alt: "The heart and message of The Pilgrim’s Journey" },
  { src: "/images/campaign/simple-spiritual-relatable.jpeg", alt: "A relatable message from The Pilgrim’s Journey" },
  { src: "/images/campaign/what-youll-discover.jpeg", alt: "What readers will discover in The Pilgrim’s Journey" },
  { src: "/images/campaign/author-profile.jpeg", alt: "Meet the author of The Pilgrim’s Journey" },
  { src: "/images/pilgrims-journey-promo.jpg", alt: "The Pilgrim’s Journey new release advertisement" },
  { src: "/images/pilgrims-journey-message.jpg", alt: "Why readers connect with The Pilgrim’s Journey" },
];

export default function BookPromoGallery() {
  return (
    <section className="book-promo-section section-pad" aria-labelledby="book-promo-heading">
      <div className="container">
        <FadeIn>
          <div className="book-promo-heading">
            <span className="eyebrow">A CLOSER LOOK AT THE BOOK</span>
            <h2 id="book-promo-heading">A journey that feels <em>like yours.</em></h2>
            <p>Explore the messages, reflections and encouragement at the heart of <em>The Pilgrim’s Journey</em>.</p>
          </div>
        </FadeIn>
        <div className="book-promo-grid">
          {promos.map((promo, index) => (
            <FadeIn className="book-promo-card" delay={index * 0.04} key={promo.src}>
              <div className="book-promo-image">
                <Image src={promo.src} alt={promo.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw" />
              </div>
            </FadeIn>
          ))}
        </div>
        <div className="book-promo-action">
          <a className="button button-dark" href="/books">Discover The Pilgrim’s Journey</a>
        </div>
      </div>
    </section>
  );
}
