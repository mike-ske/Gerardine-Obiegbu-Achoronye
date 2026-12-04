import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import FadeIn from "@/components/fade-in";

export const metadata: Metadata = { title: "About the author" };

export default function About() {
  return <>
    <section className="page-hero author-hero"><div className="container"><span className="eyebrow">THE AUTHOR BEHIND THE BOOK</span><h1>Stories of faith.<br/><em>Hope for the journey.</em></h1><p>Meet Gerardine E. Obiegbu-Achoronye, author of <em>The Pilgrim’s Journey</em>.</p><Link href="#author-story" className="button button-dark">Get to know Gerardine</Link></div></section>
    <section className="section-pad" id="author-story"><div className="container author-profile-layout"><FadeIn className="author-profile-photo"><Image className="author-photo" src="/images/gerardine-author.jpg" alt="Gerardine E. Obiegbu-Achoronye" width={800} height={1000}/><span>Author · Faith-based storyteller</span></FadeIn><FadeIn className="author-profile-copy" delay={0.1}><span className="eyebrow">ABOUT GERARDINE</span><h2>A personal journey<br/><em>shared with faith and hope.</em></h2><p className="lead">Gerardine E. Obiegbu-Achoronye is an inspirational author and faith-based storyteller who writes from a place of personal reflection and spiritual transformation.</p><p>In <em>The Pilgrim’s Journey</em>, she shares a heartfelt memoir of faith, dreams, signs and surrender. Her story explores spiritual emptiness as an invitation to seek God’s plan, trust His timing and discover renewed purpose.</p><p>Through honest testimony, biblical wisdom and reflections on the Holy Spirit, Gerardine hopes to encourage readers navigating questions of identity, faith and direction.</p><div className="author-book-note"><span className="eyebrow">HER FIRST BOOK</span><b>The Pilgrim’s Journey</b><small>Overcoming Spiritual Emptiness and Discovering God’s Plan</small></div><Link className="button button-gold" href="/books">Discover the editions</Link></FadeIn></div></section>
    <section className="author-message section-pad"><div className="container author-message-inner"><span className="eyebrow">THE BOOK’S MESSAGE</span><blockquote>“You make known to me the path of life; in Your presence there is fullness of joy.”</blockquote><p>Psalm 16:11</p><Link className="text-link" href="/programs">Explore faith and life programs →</Link></div></section>
  </>;
}
