import { requireCustomer } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function LibraryLayout({ children }: { children: React.ReactNode }) {
  await requireCustomer("/library");
  return children;
}
