import type { ContentType } from "@/config/content-types";

import {
  asLine,
  asLines,
  asList,
  asRecord,
  asYear,
  languageOfScript,
  toCreditLine,
  type Raw,
} from "./read";
import { toCountryLine } from "./country";
import { readNeodbBook } from "./neodb-book";
import type { Work } from "./types";

const ORIGIN = "https://neodb.social";
const ID = /^[0-9A-Za-z]{10,30}$/;
/** Titles and names come back in the language asked for. */
export const NEODB_HEADERS = { "Accept-Language": "zh-CN,zh;q=0.9" };

const CHINESE = ["cmn", "zh", "yue", "wuu", "nan"];
const EAST_ASIAN = [...CHINESE, "ja", "ko"];

export type NeodbCategory = "movie,tv" | "book" | "game";

export function neodbSearchUrl(query: string, category: NeodbCategory): string {
  const url = new URL("/api/catalog/search", ORIGIN);
  url.searchParams.set("query", query);
  url.searchParams.set("category", category);
  return url.href;
}

/**
 * Null for an id of another shape. NeoDB redirects from the film address to
 * the right one for a series, a season, a book, or a merged entry.
 */
export function neodbWorkUrl(id: string): string | null {
  return ID.test(id) ? `${ORIGIN}/api/movie/${id}` : null;
}

function readType(raw: Raw, languages: string[]): ContentType {
  const genres = asLines(raw.genre).map((genre) => genre.toLowerCase());
  if (genres.includes("documentary")) return "DOCUMENTARY";
  // A cartoon from elsewhere is an ordinary film or series.
  if (genres.includes("animation") && EAST_ASIAN.includes(languages[0])) {
    return "ANIME";
  }
  return raw.type === "Movie" ? "FILM" : "SERIES";
}

function readLanguage(title: string, languages: string[], areas: string[]) {
  const byScript = languageOfScript(title);
  if (byScript) return byScript;

  const [language] = languages;
  if (language === "yue") return "yue";
  if (CHINESE.includes(language)) {
    const traditional =
      !areas.includes("CN") && (areas.includes("TW") || areas.includes("HK"));
    return traditional ? "zh-Hant" : "zh-Hans";
  }
  return language === "nb" ? "no" : (language ?? null);
}

/** Null for a record of another kind, such as an album. */
export function readNeodbWork(value: unknown): Work | null {
  const raw = asRecord(value);
  const id = asLine(raw.uuid);
  const path = asLine(raw.url);
  if (!ID.test(id) || !/^\/[a-z/]+\/[0-9A-Za-z]+$/.test(path)) return null;

  const origin = { source: "NEODB", id, url: ORIGIN + path } as const;
  if (raw.type === "Edition") return readNeodbBook(raw, origin);
  if (raw.type === "Game") return readGame(raw, origin);
  return ["Movie", "TVShow", "TVSeason"].includes(String(raw.type))
    ? readScreenWork(raw, origin)
    : null;
}

/** Backs up Bangumi (ADR-0046), so it reads no more than the basics. */
function readGame(
  raw: Raw,
  origin: Pick<Work, "source" | "id" | "url">,
): Work | null {
  const title = asLine(raw.display_title) || asLine(raw.title);
  if (title === "") return null;

  return {
    ...origin,
    type: "GAME",
    title,
    originalTitle: null,
    originalLanguage: null,
    creator: toCreditLine(asLines(raw.developer)),
    year: asYear(raw.release_year) ?? asYear(raw.release_date),
    coverUrl: asLine(raw.cover_image_url) || null,
  };
}

function readScreenWork(
  raw: Raw,
  origin: Pick<Work, "source" | "id" | "url">,
): Work | null {
  const shown = asLine(raw.display_title) || asLine(raw.title);
  // NeoDB adds the title of the whole series: "Planet Earth II (Planet Earth)".
  const title =
    (raw.type === "TVSeason" && shown.replace(/\s*\([^()]*\)$/, "")) || shown;
  if (title === "") return null;

  const languages = asLines(raw.language);
  const original = asLine(raw.orig_title);
  const directors = asLines(raw.director);
  const writers = asLines(raw.playwright);
  // A season lists the director of every episode; its first writer is
  // usually the one who made the series.
  const creators =
    raw.type !== "Movie" && directors.length > 3 && writers.length > 0
      ? writers.slice(0, 1)
      : directors;
  const hasOriginal = original !== "" && original !== title;

  return {
    ...origin,
    type: readType(raw, languages),
    title,
    originalTitle: hasOriginal ? original : null,
    originalLanguage: hasOriginal
      ? readLanguage(original, languages, asLines(raw.area))
      : null,
    creator: toCreditLine(creators),
    facts: {
      country: toCountryLine(asLines(raw.area)),
      cast: toCreditLine(asLines(raw.actor)) ?? "",
    },
    // Search results often leave the year out; the record itself has it.
    year: asYear(raw.year) ?? asYear(raw.release_date),
    coverUrl: asLine(raw.cover_image_url) || null,
  };
}

export function readNeodbResults(value: unknown): Work[] {
  return asList(asRecord(value).data).flatMap(
    (entry) => readNeodbWork(entry) ?? [],
  );
}
