import { requireAdmin } from "@/lib/server-auth";
import AdminSidebar from "@/components/admin-sidebar";
import AdminTopbar from "@/components/admin-topbar";

export const dynamic = "force-dynamic";

export default async function AdminManagementLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <section className="admin-shell"><AdminSidebar/><main className="admin-main"><AdminTopbar subtitle="Manage your catalogue, customers and store settings."/>{children}</main></section>;
}
