import { requireAdmin } from "@/lib/server-auth";
import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/icon";

export const dynamic = "force-dynamic";

export default async function AdminManagementLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const sections = [["Overview", "/admin", "book"], ["Categories & genres", "/admin/manage/categories", "book"], ["Authors", "/admin/manage/authors", "user"], ["Publishers", "/admin/manage/publishers", "package"], ["Customers", "/admin/manage/customers", "user"], ["Consultation requests", "/admin/manage/consultations", "mail"], ["Shipping & delivery", "/admin/manage/shipping_methods", "package"], ["Discounts & promotions", "/admin/manage/discounts", "check"], ["Pages & content", "/admin/manage/pages", "book"], ["Settings", "/admin/manage/settings", "shield"]];
  return <div className="manage-workspace"><aside className="manage-sidebar"><Link href="/admin" className="manage-brand"><Image src="/images/gerardine-dove-logo.jpeg" alt="" width={38} height={38}/><span><b>GERARDINE</b><small>BOOKSTORE ADMIN</small></span></Link><span className="admin-side-label">MANAGEMENT</span><nav>{sections.map(([label, href, icon]) => <Link key={href} href={href}><Icon name={icon} size={17}/><span>{label}</span></Link>)}</nav><Link className="manage-sidebar-return" href="/admin">Return to overview</Link></aside><div className="manage-content">{children}</div></div>;
}
