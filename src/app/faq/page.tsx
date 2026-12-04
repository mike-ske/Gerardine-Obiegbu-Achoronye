import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Frequently asked questions" };

const faqs = [
  ["What editions are available?", "The Pilgrim’s Journey is available in eBook, audiobook, paperback and hardcover editions."],
  ["How much does each edition cost?", "Current prices are shown on each book edition page. Shipping, where applicable, is additional and shown at checkout."],
  ["When will I receive my eBook?", "After payment is verified and the eBook file is available, you can access it from your account library."],
  ["Can I listen to the audiobook online?", "After your purchase is verified and the audio file is available, you can open the audiobook from your account library."],
  ["Do you ship printed books internationally?", "Available delivery options and shipping charges are shown during checkout for your address."],
  ["What payment methods can I use?", "Payment options are presented by the secure checkout provider when you place an order. Prices are displayed in USD."],
  ["How do I access a learning program?", "Sign in or create an account before enrolling. Verified program enrollments appear in your account library."],
  ["I need help with an order. What should I do?", "Contact us with your order number and the email address used at checkout so we can help."],
] as const;

export default function FAQ() {
  return <>
    <section className="page-hero faq-hero"><div className="container"><span className="eyebrow">HELP CENTRE</span><h1>Good questions.<br/><em>Clear answers.</em></h1><p>Helpful information about editions, payments, digital access and orders.</p></div></section>
    <section className="section-pad"><div className="container faq-page-layout"><aside className="faq-help-card"><div className="faq-help-image" role="img" aria-label="Books arranged on a shelf in a quiet library"/><div className="faq-help-copy"><span className="eyebrow">NEED A HAND?</span><h2>We’re here<br/>to help.</h2><p>If you can’t find your answer, send us a message and include your order details if you have them.</p><Link className="button button-gold" href="/contact">Contact the team</Link><Link className="text-link" href="/contact#schedule">Book a conversation →</Link></div></aside><div className="faq-main"><div className="faq-section-heading"><span className="eyebrow">COMMON QUESTIONS</span><h2>Everything you need<br/><em>to know.</em></h2><p>Choose a question to read the answer.</p></div><div className="faq-list">{faqs.map(([question, answer], index) => <details key={question} className="faq-item"><summary><span className="faq-number">0{index + 1}</span>{question}<span className="faq-toggle" aria-hidden="true">＋</span></summary><p>{answer}</p></details>)}</div></div></div></section>
  </>;
}
