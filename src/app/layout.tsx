import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteShell from "@/components/site-shell";

const shareImage = "/images/gerardine-dove-logo.jpeg";
const siteTitle = "Gerardine Bookstore | The Pilgrim’s Journey";
const siteDescription = "Discover The Pilgrim’s Journey by Gerardine E. Obiegbu-Achoronye: a story of faith, hope and discovering God’s plan. Explore the eBook and audiobook.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://gerardine-obiegbu-achoronye.vercel.app" : "http://localhost:3000")),
  title: { default: siteTitle, template: "%s | Gerardine Bookstore" },
  description: siteDescription,
  applicationName: "Gerardine Bookstore",
  authors: [{ name: "Gerardine E. Obiegbu-Achoronye" }],
  icons: { icon: [{ url: "/favicon.png", type: "image/png" }], apple: "/favicon.png" },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    siteName: "Gerardine Bookstore",
    locale: "en_US",
    type: "website",
    images: [{ url: shareImage, width: 1030, height: 1024, alt: "Gerardine Bookstore dove and hands logo" }],
  },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription, images: [shareImage] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><SiteShell>{children}</SiteShell></body></html>;
}
