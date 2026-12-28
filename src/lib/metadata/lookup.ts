import { bangumiWorkUrl, readBangumiWork } from "./bangumi";
import { NEODB_HEADERS, neodbWorkUrl, readNeodbWork } from "./neodb";
import { requestSource } from "./request";
import type { Work, WorkLookup, WorkSource } from "./types";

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
    const response = await requestSource(url, headers, fetcher);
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
