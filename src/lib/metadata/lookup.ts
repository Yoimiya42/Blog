import { findAppleSongs, type Ask } from "./apple";
import { bangumiWorkUrl, readBangumiWork } from "./bangumi";
import { NEODB_HEADERS, neodbWorkUrl, readNeodbWork } from "./neodb";
import { failureOf, requestSource } from "./request";
import type { Work, WorkFailure, WorkLookup, WorkSource } from "./types";

/** Songs by id. A classical track also gets its programme (FR-LIFE-16). */
async function findSongs(
  ids: readonly string[],
  ask: Ask,
): Promise<Map<string, Work>> {
  const songs = await findAppleSongs(ids, ask);
  if (![...songs.values()].some(({ type }) => type === "CLASSICAL")) {
    return songs;
  }

  // The vocabulary is large, and only the Worker needs it.
  const { describeClassical } = await import("./classical/describe");
  return new Map(
    [...songs].map(([id, song]) => {
      const programme =
        song.type === "CLASSICAL"
          ? describeClassical({
              title: song.title,
              album: song.edition,
              artist: song.creator ?? "",
            })
          : null;
      return [id, programme ? { ...song, programme } : song];
    }),
  );
}

const SOURCES: Record<
  WorkSource,
  {
    headers?: Record<string, string>;
    find: (id: string, ask: Ask) => Promise<Work | null>;
  }
> = {
  NEODB: {
    headers: NEODB_HEADERS,
    async find(id, ask) {
      const url = neodbWorkUrl(id);
      return url === null ? null : readNeodbWork(await ask(url));
    },
  },
  BANGUMI: {
    async find(id, ask) {
      const url = bangumiWorkUrl(id);
      return url === null ? null : readBangumiWork(await ask(url));
    },
  },
  APPLE: {
    find: async (id, ask) => (await findSongs([id], ask)).get(id) ?? null,
  },
};

/** The source answered, but not with a work. */
class SourceRefusedError extends Error {
  constructor(status: number) {
    super(`source answered with status ${status}`);
    this.reason = failureOf(status);
  }
  readonly reason: WorkFailure;
}

function createAsk(
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Ask {
  return async (url) => {
    const response = await requestSource(url, headers, fetcher);
    if (response.status === 404 || response.status === 410) return null;
    if (!response.ok) throw new SourceRefusedError(response.status);
    return response.json();
  };
}

function toFailure(source: WorkSource, id: string, error: unknown) {
  if (error instanceof SourceRefusedError) return error.reason;
  console.error(
    JSON.stringify({
      event: "metadata.lookup_failed",
      source,
      id,
      error: String(error),
    }),
  );
  return "unavailable";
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
  const { find, headers = {} } = SOURCES[source];

  try {
    const work = await find(id, createAsk(headers, fetcher));
    return work ? { ok: true, work } : { ok: false, reason: "not_found" };
  } catch (error) {
    return { ok: false, reason: toFailure(source, id, error) };
  }
}

/** Several songs in at most five requests. An unknown one is absent. */
export async function lookUpSongs(
  ids: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<
  { ok: true; songs: Map<string, Work> } | { ok: false; reason: WorkFailure }
> {
  try {
    const songs = await findSongs(ids, createAsk({}, fetcher));
    return { ok: true, songs };
  } catch (error) {
    return { ok: false, reason: toFailure("APPLE", ids.join(","), error) };
  }
}
