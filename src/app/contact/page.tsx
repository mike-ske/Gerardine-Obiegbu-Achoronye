import type { Metadata } from "next";
import Link from "next/link";
import FadeIn from "@/components/fade-in";

export const metadata: Metadata = {
  title: "Book a call with Gerardine",
  description: "Book a conversation about mentoring, life purpose coaching or prayer.",
};

export default function ContactPage() {
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;
  return <>
    <section className="page-hero booking-hero">
      <div className="container">
        <span className="eyebrow">LET’S CONNECT</span>
        <h1>A conversation for<br/><em>your next step.</em></h1>
        <p>Book a call with Gerardine for personal mentoring, life purpose coaching or prayer and spiritual encouragement.</p>
        <a className="button button-dark" href="#schedule">Book a call</a>
      </div>
    </section>
    <section className="section-pad">
      <div className="container contact-grid consultation-intro">
        <FadeIn>
          <span className="eyebrow">HOW CAN WE SUPPORT YOU?</span>
          <h2>Let’s focus on<br/><em>what matters to you.</em></h2>
          <p className="lead">Choose the kind of conversation that best reflects what you need right now. Your call is a space to be heard, encouraged and supported.</p>
          <div className="contact-note"><span>01</span><div><b>Mentoring</b><p>Talk through a personal, spiritual or life decision with thoughtful guidance and encouragement.</p></div></div>
          <div className="contact-note"><span>02</span><div><b>Life Purpose Coaching</b><p>Explore your gifts, direction and next steps as you seek clarity about your purpose.</p></div></div>
          <div className="contact-note"><span>03</span><div><b>Prayer</b><p>Arrange a conversation centred on prayer, faith and spiritual encouragement.</p></div></div>
          <a className="button button-gold" href="#schedule">Choose a time</a>
        </FadeIn>
        <FadeIn className="consultation-art" delay={0.1}>
          <div className="mentoring-conversation-photo" role="img" aria-label="A peaceful, welcoming space for reflection and conversation"/>
          <span className="consultation-art-caption">MENTORING · PURPOSE · PRAYER</span>
        </FadeIn>
      </div>
    </section>
    <section className="section-pad consultation-form-section" id="schedule">
      <div className="container calendly-panel">
        <FadeIn>
          <span className="eyebrow">BOOK YOUR CONVERSATION</span>
          <h2>Choose a time<br/><em>that works for you.</em></h2>
          <p className="lead">Use the calendar below to request a call with Gerardine about mentoring, life purpose coaching or prayer.</p>
          {bookingUrl ? <iframe title="Schedule a call with Gerardine" src={`${bookingUrl}${bookingUrl.includes("?") ? "&" : "?"}embed_type=Inline&hide_event_type_details=1`} className="calendly-embed" /> : <div className="calendly-placeholder"><p>The booking calendar will appear here once the calendar event link is configured.</p><p>For now, email <a href="mailto:gachoronye@gmail.com?subject=Book%20a%20call%20with%20Gerardine">gachoronye@gmail.com</a> to arrange a conversation.</p></div>}
        </FadeIn>
      </div>
    </section>
    <section className="section-pad consultation-resources">
      <div className="container">
        <FadeIn>
          <span className="eyebrow">STAY CONNECTED</span>
          <h2 className="consultation-heading">Continue the<br/><em>journey with Gerardine.</em></h2>
          <p className="lead">Explore her book and follow along for more faith, hope and encouragement.</p>
          <div className="resource-grid">
            <Link href="/books" className="resource-card"><b>Explore The Pilgrim’s Journey</b><span>Discover the book and available editions.</span><span className="text-link">Visit the bookstore →</span></Link>
            <a href="https://www.youtube.com/results?search_query=Gerardine+Obiegbu-Achoronye" target="_blank" rel="noopener noreferrer" className="resource-card"><b>Find Gerardine on YouTube</b><span>Explore videos and conversations about faith and life.</span><span className="text-link">Search YouTube →</span></a>
            <a href="https://www.facebook.com/share/156Wac1wHjJ/" target="_blank" rel="noopener noreferrer" className="resource-card"><b>Join the Facebook community</b><span>Follow Gerardine’s updates and join the conversation.</span><span className="text-link">Visit Facebook →</span></a>
          </div>
        </FadeIn>
      </div>
    </section>
  </>;
}
