import "server-only";
import { getLaravelApiUrl } from "@/lib/backend-url";

export async function laravelGet<T>(path: string): Promise<T> {
  const response = await fetch(new URL(`/api/v1/${path.replace(/^\//, "")}`, getLaravelApiUrl()), {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`The bookstore API returned ${response.status}.`);
  return response.json() as Promise<T>;
}

/** Fetch every page of the Laravel catalogue instead of silently stopping at page one. */
export async function laravelGetAllCatalog<T>(): Promise<T[]> {
  const products: T[] = [];
  let page = 1;
  let lastPage = 1;

  while (page <= lastPage) {
    const result = await laravelGet<{
      products?: T[];
      meta?: { last_page?: number };
    }>(`catalog?page=${page}`);
    products.push(...(result.products || []));

    const reportedLastPage = Number(result.meta?.last_page ?? page);
    lastPage = Number.isFinite(reportedLastPage) ? Math.max(page, reportedLastPage) : page;
    page += 1;
  }

  return products;
}
