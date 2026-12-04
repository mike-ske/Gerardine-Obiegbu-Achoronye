import { requireCustomer } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function CustomerOrdersLayout({ children }: { children: React.ReactNode }) {
  await requireCustomer("/account/orders");
  return children;
}
