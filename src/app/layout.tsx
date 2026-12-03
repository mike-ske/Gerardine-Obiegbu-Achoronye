import type {Metadata,Viewport} from "next";import "./globals.css";import SiteShell from "@/components/site-shell";
export const metadata:Metadata={metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://gerardine-obiegbu-achoronye.vercel.app"),title:{default:"Gerardine Bookstore | The Pilgrim’s Journey",template:"%s | Gerardine Bookstore"},description:"Discover The Pilgrim’s Journey in eBook, audiobook, paperback and hardcover editions.",openGraph:{title:"Gerardine Bookstore",description:"Stories for the journey.",type:"website"}};
export const viewport:Viewport={width:"device-width",initialScale:1,maximumScale:5};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><SiteShell>{children}</SiteShell></body></html>}
