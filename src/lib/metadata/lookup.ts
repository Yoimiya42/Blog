import { bangumiWorkUrl, readBangumiWork } from "./bangumi";
import { NEODB_HEADERS, neodbWorkUrl, readNeodbWork } from "./neodb";
import type { Work, WorkLookup, WorkSource } from "./types";

const ALLOWED_HOSTS = ["neodb.social", "api.bgm.tv"];
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8_000;
/** Bangumi asks clients to name their project (ADR-0046). */
const USER_AGENT = "Yoimiya42/Blog (https://github.com/Yoimiya42/Blog)";

const SOURCES: Record<
  WorkSource,
  {
    toUrl: (id: string) => string | null;
    read: (value: unknown) => Work | null;
    headers?: Record<string, string>;
  }
> = {
  NEODB: { toUrl: neodbWorkUrl, read: readNeodbWork, headers: NEODB_HEADERS },
  BANGUMI: { toUrl: bangumiWorkUrl, read: readBangumiWork },
};

/** Follows redirects by hand, because each host must be allowed. */
async function request(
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

/**
 * Asks the source for one work. Runs in the Worker: the browser's copy of the
 * facts and addresses is never trusted (ADR-0046). The answer may carry
 * another id than the one asked for, when the source has merged two entries.
 */
export async function lookUpWork(
  source: WorkSource,
  id: string,
  fetcher: typeof fetch = fetch,
): Promise<WorkLookup> {
  const { toUrl, read, headers = {} } = SOURCES[source];
  const url = toUrl(id);
  if (!url) return { ok: false, reason: "not_found" };

  try {
    const response = await request(url, headers, fetcher);
    if (response.status === 404 || response.status === 410) {
      return { ok: false, reason: "not_found" };
    }
    if (!response.ok) {
      const reason = response.status === 429 ? "busy" : "unavailable";
      return { ok: false, reason };
    }
    const work = read(await response.json());
    return work ? { ok: true, work } : { ok: false, reason: "not_found" };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "metadata.lookup_failed",
        source,
        id,
        error: String(error),
      }),
    );
    return { ok: false, reason: "unavailable" };
  }
}
