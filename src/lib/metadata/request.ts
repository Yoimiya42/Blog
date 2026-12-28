import type { WorkFailure } from "./types";

/** Every host the Worker may read for the life list (ADR-0046). */
const ALLOWED_HOSTS = [
  "neodb.social",
  "api.bgm.tv",
  "lain.bgm.tv",
  "itunes.apple.com",
];
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8_000;
/** Bangumi asks clients to name their project (ADR-0046). */
const USER_AGENT = "Yoimiya42/Blog (https://github.com/Yoimiya42/Blog)";

/** Apple answers 403, not 429, to more than about 20 requests a minute. */
export function failureOf(status: number): WorkFailure {
  return status === 429 || status === 403 ? "busy" : "unavailable";
}

/** Follows redirects by hand, because each host must be allowed. */
export async function requestSource(
  start: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<Response> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(start);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (url.protocol !== "https:" || !ALLOWED_HOSTS.includes(url.host)) {
      throw new Error(`metadata host is not allowed: ${url.host}`);
    }
    const response = await fetcher(url.href, {
      headers: { ...headers, "User-Agent": USER_AGENT },
      redirect: "manual",
      signal,
    });
    const location = response.headers.get("Location");
    if (response.status < 300 || response.status >= 400 || !location) {
      return response;
    }
    url = new URL(location, url);
  }

  throw new Error("metadata source redirected too often");
}
