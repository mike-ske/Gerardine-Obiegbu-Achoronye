import { requireAdmin } from "@/lib/server-auth";
import AdminDashboard from "./page-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  return <AdminDashboard />;
}
