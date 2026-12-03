"use client";
import {usePathname} from "next/navigation";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import {CartProvider} from "@/components/cart-context";
import ScrollReveal from "@/components/scroll-reveal";
export default function SiteShell({children}:{children:React.ReactNode}){
 const pathname=usePathname();
 const isAdmin=pathname==="/admin"||pathname.startsWith("/admin/");
 const isAccount=pathname==="/account"||pathname.startsWith("/account/");
 const isStandalone=isAdmin||isAccount;
 return <CartProvider><ScrollReveal/>{!isStandalone&&<SiteHeader/>}<main className={isStandalone?"standalone-page-main":"page-main"}>{children}</main>{!isStandalone&&<SiteFooter/>}</CartProvider>;
}