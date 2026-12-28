import type { ContentType } from "@/config/content-types";

import type { Programme } from "./classical/describe";

/** Catalogues that entries are filled from (ADR-0046). */
export const WORK_SOURCES = {
  NEODB: { name: "NeoDB", hasCovers: true },
  BANGUMI: { name: "Bangumi", hasCovers: true },
  // Its covers may stand only beside Apple's badge (ADR-0046).
  APPLE: { name: "Apple Music", hasCovers: false },
} as const;

export type WorkSource = keyof typeof WORK_SOURCES;

export function isWorkSource(value: unknown): value is WorkSource {
  return typeof value === "string" && Object.hasOwn(WORK_SOURCES, value);
}

export interface WorkFacts {
  /** Chinese names, the main one first. For a book, the author's. */
  country?: string;
  /** The leading actors as one line. */
  cast?: string;
  pages?: string;
  /** Minutes and seconds: `5:12`. */
  length?: string;
}

/** One work as a source describes it. */
export interface Work {
  source: WorkSource;
  /** Id at the source. */
  id: string;
  /** The page a visitor may open. */
  url: string;
  type: ContentType;
  title: string;
  /** Null when it only repeats the title. */
  originalTitle: string | null;
  /** `lang` tag of the original title. */
  originalLanguage: string | null;
  creator: string | null;
  year: number | null;
  /** Tells editions of one book apart in the results. Never stored. */
  edition?: string;
  /** Shown by the displays; blank or absent when the source has none. */
  facts?: WorkFacts;
  /** For a classical track whose composer is recognised (FR-LIFE-16). */
  programme?: Programme;
  /** Downloaded by the Worker, never shown from the source (PRD 4.4). */
  coverUrl: string | null;
}

/** `busy` is a rate limit; `unavailable` is every other failure. */
export type WorkFailure = "busy" | "unavailable";

export type WorkSearch =
  | { ok: true; source: WorkSource; works: Work[] }
  | { ok: false; source: WorkSource; reason: WorkFailure };

export type WorkLookup =
  { ok: true; work: Work } | { ok: false; reason: WorkFailure | "not_found" };
