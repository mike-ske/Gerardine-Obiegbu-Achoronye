import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/icon";

export default function SiteFooter() {
  return <footer className="site-footer"><div className="footer-grid"><div>
    <Link href="/" className="brand footer-brand"><Image className="brand-mark" src="/images/gerardine-dove-logo.jpeg" alt="Gerardine Bookstore logo" width={42} height={42}/><span><b>GERARDINE E. O.</b><small>AUTHOR · THE PILGRIM’S JOURNEY</small></span></Link>
    <p>Stories for the journey. Thoughtfully created to inspire, encourage and stay with you.</p>
    <div className="footer-socials" aria-label="Social media"><a href="https://www.facebook.com/share/156Wac1wHjJ/" target="_blank" rel="noopener noreferrer" aria-label="Visit Gerardine on Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.4 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.2v3.2H10V21h3.4Z"/></svg></a><a href="mailto:gachoronye@gmail.com" aria-label="Email Gerardine"><Icon name="mail" size={18}/></a></div>
  </div><div><h4>Explore</h4><Link href="/books">The book</Link><Link href="/about">Our story</Link><Link href="/faq">FAQs</Link></div><div><h4>Customer care</h4><Link href="/contact">Book a call</Link><Link href="/shipping-returns">Shipping & returns</Link><Link href="/account">My account</Link></div><div><h4>Information</h4><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms & conditions</Link><a href="mailto:gachoronye@gmail.com">gachoronye@gmail.com</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Gerardine Bookstore. All rights reserved.</span><span>Made for readers, wherever life takes you.</span></div></footer>;
}
