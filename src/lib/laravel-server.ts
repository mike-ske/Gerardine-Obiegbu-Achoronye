import "server-only";
import { getLaravelApiUrl } from "@/lib/backend-url";

export async function laravelGet<T>(path: string): Promise<T> {
  const response = await fetch(new URL(`/api/v1/${path.replace(/^\//, "")}`, getLaravelApiUrl()), { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`The bookstore API returned ${response.status}.`);
  return response.json() as Promise<T>;
}
