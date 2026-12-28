import {
  BANGUMI_SEARCH_URL,
  bangumiSearchRequest,
  readBangumiResults,
} from "./bangumi";
import { NEODB_HEADERS, neodbSearchUrl, readNeodbResults } from "./neodb";
import type { Work, WorkSearch, WorkSource } from "./types";

const TIMEOUT_MS = 10_000;

/** What the owner looks for, which decides the source (ADR-0046). */
export type WorkKind = "SCREEN" | "ANIME";

/** Runs in the browser. Never rejects, unless `signal` stopped it. */
async function search(
  source: WorkSource,
  url: string,
  init: RequestInit,
  read: (value: unknown) => Work[],
  signal: AbortSignal,
): Promise<WorkSearch> {
  signal.throwIfAborted();
  const request = new AbortController();
  const stop = () => request.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  signal.addEventListener("abort", stop);

  try {
    const response = await fetch(url, { ...init, signal: request.signal });
    if (!response.ok) {
      const reason = response.status === 429 ? "busy" : "unavailable";
      return { ok: false, source, reason };
    }
    return { ok: true, source, works: read(await response.json()) };
  } catch {
    signal.throwIfAborted();
    return { ok: false, source, reason: "unavailable" };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

export async function searchWorks(
  kind: WorkKind,
  query: string,
  signal: AbortSignal,
): Promise<WorkSearch> {
  const searchNeodb = () =>
    search(
      "NEODB",
      neodbSearchUrl(query),
      { headers: NEODB_HEADERS },
      readNeodbResults,
      signal,
    );
  if (kind === "SCREEN") return searchNeodb();

  const bangumi = await search(
    "BANGUMI",
    BANGUMI_SEARCH_URL,
    bangumiSearchRequest(query),
    readBangumiResults,
    signal,
  );
  if (bangumi.ok && bangumi.works.length > 0) return bangumi;

  const fallback = await searchNeodb();
  if (!fallback.ok) return bangumi;
  const works = fallback.works.filter((work) => work.type === "ANIME");
  // Nothing in either: the answer of the first source stands.
  return works.length === 0 && bangumi.ok ? bangumi : { ...fallback, works };
}
