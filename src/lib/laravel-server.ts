import "server-only";

const apiBase = process.env.LARAVEL_API_URL;

export async function laravelGet<T>(path: string): Promise<T> {
  if (!apiBase) throw new Error("LARAVEL_API_URL is required to connect to the bookstore backend.");
  const response = await fetch(new URL(`/api/v1/${path.replace(/^\//, "")}`, apiBase), { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`The bookstore API returned ${response.status}.`);
  return response.json() as Promise<T>;
}
