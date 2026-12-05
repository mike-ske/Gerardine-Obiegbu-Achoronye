import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import FadeIn from "@/components/fade-in";
import BookPromoGallery from "@/components/book-promo-gallery";

export const metadata: Metadata = { title: "About Gerardine E. Obiegbu-Achoronye" };

export default function About() {
  return <>
    <section className="page-hero author-hero"><div className="container"><span className="eyebrow">MEET THE AUTHOR & COACH</span><h1>A life of service.<br/><em>A heart for purpose.</em></h1><p>Get to know Gerardine E. Obiegbu-Achoronye—public administrator, certified life coach, Christian wellness coach and author of <em>The Pilgrim’s Journey</em>.</p><Link href="#author-story" className="button button-dark">Get to know Gerardine</Link></div></section>

    <section className="section-pad" id="author-story"><div className="container author-profile-layout"><FadeIn className="author-profile-photo"><Image className="author-photo" src="/images/gerardine-author.jpg" alt="Gerardine E. Obiegbu-Achoronye" width={800} height={1000}/><span>Author · Public Administrator · Life Coach</span></FadeIn><FadeIn className="author-profile-copy" delay={0.1}><span className="eyebrow">ABOUT GERARDINE</span><h2>Meet Gerardine E. Obiegbu-Achoronye</h2><p className="lead">Gerardine E. Obiegbu-Achoronye is a Public Administrator by profession and academic training, holding both first and second degrees in Public Administration.</p><p>She is a certified Life Coach and a Christian Wellness Coach. Across more than two decades of professional experience, she has worked and developed expertise in Management, Business, Training, Human Capital Development, Safety, Facility Management, Effective Communication, Humanitarian Service, and Christian Training and Mentoring, among other fields.</p><p>Her wealth of knowledge is grounded in both academic learning and practical experience. She brings a thoughtful, service-oriented approach to her work, with a strong commitment to helping people grow, find direction and become better versions of themselves.</p><p>Through her writing, coaching and mentoring, Gerardine seeks to encourage reflection, strengthen faith and help people navigate life's seasons with purpose and responsibility.</p><div className="author-book-note"><span className="eyebrow">HER BOOK</span><b>The Pilgrim’s Journey</b><small>Overcoming Spiritual Emptiness and Discovering God’s Plan</small></div><Link className="button button-gold" href="/books">Explore the book</Link></FadeIn></div></section>

    <BookPromoGallery />

    <section className="author-message section-pad"><div className="container author-message-inner"><span className="eyebrow">A PERSONAL WORD TO VISITORS</span><blockquote>“If you are here to explore, learn, study or make a purchase, you are welcome. May your time here bring value, encouragement and meaningful growth.”</blockquote><p>Enjoy the journey, and stay blessed.</p><Link className="text-link" href="/programs">Explore mentoring and learning programs →</Link></div></section>
  </>;
}
