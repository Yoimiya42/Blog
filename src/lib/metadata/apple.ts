import { asLine, asList, asRecord, asYear } from "./read";
import type { Work } from "./types";

const ORIGIN = "https://itunes.apple.com";
const ID = /^[1-9]\d{4,14}$/;
const RESULT_LIMIT = 20;

/** Apple answers up to 200 ids at once. */
export const SONGS_PER_LOOKUP = 50;
/** Crossover and film music carry other names. */
const CLASSICAL_GENRE = /^(?:古典(?:樂|乐)?|classical|クラシック)$/iu;
/** The store of mainland China spells Japanese titles in Latin letters. */
const JAPANESE_GENRE = /^J-|日本|日语|动漫|アニメ|anime|enka/iu;

/** Kana means Japan. Other Han text finds Chinese songs best in Hong Kong. */
function storeFor(query: string): string {
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) return "jp";
  return /\p{Script=Han}/u.test(query) ? "hk" : "us";
}

export function appleSearchUrl(query: string): string {
  const url = new URL("/search", ORIGIN);
  url.searchParams.set("term", query);
  url.searchParams.set("country", storeFor(query));
  url.searchParams.set("media", "music");
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", String(RESULT_LIMIT));
  return url.href;
}

/** Asks for one address. Null when nothing is there. */
export type Ask = (url: string) => Promise<unknown>;

/**
 * Songs by id; an unknown one is absent. An id is the same in every store. The
 * store of mainland China comes first: it answers no search, but it knows
 * songs by id and writes Chinese titles in simplified characters, as this site
 * does. Japanese songs then take their own titles from Japan.
 */
export async function findAppleSongs(
  ids: readonly string[],
  ask: Ask,
): Promise<Map<string, Work>> {
  const found = new Map<string, Work>();

  /** Returns the ids of the Japanese songs among the answers. */
  async function askStore(store: string, wanted: string[]): Promise<string[]> {
    if (wanted.length === 0) return [];
    const answer = await ask(
      `${ORIGIN}/lookup?id=${wanted.join(",")}&country=${store}`,
    );
    return asList(asRecord(answer).results).flatMap((entry) => {
      const song = readAppleSong(entry);
      if (!song || !wanted.includes(song.id)) return [];
      found.set(song.id, song);
      const genre = asLine(asRecord(entry).primaryGenreName);
      return JAPANESE_GENRE.test(genre) ? [song.id] : [];
    });
  }

  const valid = [...new Set(ids)].filter((id) => ID.test(id));
  const japanese = await askStore("cn", valid);
  await askStore("jp", japanese);
  for (const store of ["hk", "jp", "us"]) {
    await askStore(
      store,
      valid.filter((id) => !found.has(id)),
    );
  }
  return found;
}

/** Only the parts that name the song: no campaign or language parameters. */
function toSongUrl(raw: unknown): string | null {
  let url: URL;
  try {
    url = new URL(asLine(raw));
  } catch {
    return null;
  }
  const song = url.searchParams.get("i");
  if (url.origin !== "https://music.apple.com" || !song) return null;
  return `${url.origin}${url.pathname}?i=${encodeURIComponent(song)}`;
}

/** 312067 milliseconds as `5:12`. */
function toLength(milliseconds: unknown): string {
  if (typeof milliseconds !== "number" || !(milliseconds > 0)) return "";
  const seconds = Math.round(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Null for a record that is not a song, such as an album or a video. */
export function readAppleSong(value: unknown): Work | null {
  const raw = asRecord(value);
  const id = String(raw.trackId ?? "");
  const title = asLine(raw.trackName);
  const url = toSongUrl(raw.trackViewUrl);
  if (raw.kind !== "song" || !ID.test(id) || title === "" || !url) return null;

  return {
    source: "APPLE",
    id,
    url,
    type: CLASSICAL_GENRE.test(asLine(raw.primaryGenreName))
      ? "CLASSICAL"
      : "SONG",
    title,
    originalTitle: null,
    originalLanguage: null,
    creator: asLine(raw.artistName) || null,
    // The year of the release listed: a remaster looks recent.
    year: asYear(raw.releaseDate),
    edition: asLine(raw.collectionName) || undefined,
    facts: { length: toLength(raw.trackTimeMillis) },
    coverUrl: null,
  };
}

export function readAppleSongs(value: unknown): Work[] {
  return asList(asRecord(value).results).flatMap(
    (entry) => readAppleSong(entry) ?? [],
  );
}
