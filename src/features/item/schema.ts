import type { ContentType, LifeCategory } from "@/config/content-types";
import type { WorkFailure, WorkSource } from "@/lib/metadata";

/** FR-LIFE-02. Stored without a database check (ADR-0048). */
export const ITEM_STATUSES = ["WISHLIST", "DOING", "DONE", "DROPPED"] as const;

export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  WISHLIST: "Wishlist",
  DOING: "In progress",
  DONE: "Done",
  DROPPED: "Dropped",
};

/** How a long-running game is played. Null for every other work (ADR-0048). */
export const ITEM_PACES = ["MAIN", "CASUAL"] as const;

export type ItemPace = (typeof ITEM_PACES)[number];

/** States of a long-running game in the admin. The rest are not offered. */
export const LONG_RUNNING_LABELS = {
  MAIN: "Main game",
  CASUAL: "Now and then",
  DONE: "Left",
  WISHLIST: "Wishlist",
} as const;

export const ITEM_HOURS_MAX = 99_999;

/**
 * Facts for display only, kept in `meta` (ADR-0048). For a classical track the
 * title is the Chinese name of the work, the creator its composer, the original
 * title the name of the track, and the year the first year of composition
 * (FR-LIFE-16).
 */
export const FACT_FIELDS = [
  "country",
  "cast",
  "pages",
  "length",
  "nickname",
  "catalogue",
  "movement",
  "performers",
] as const;

export type FactField = (typeof FACT_FIELDS)[number];

/** Blank for an unknown value. */
export type ItemFacts = Record<FactField, string>;

export const FACT_MAX_LENGTH = 200;

/** FR-LIFE-04, mirrored by a CHECK constraint. Empty is not zero. */
export const ITEM_SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** Languages offered for an original title, as `lang` tags (ADR-0047). */
export const ORIGINAL_LANGUAGES = {
  en: "English",
  ja: "Japanese",
  ko: "Korean",
  yue: "Cantonese",
  "zh-Hant": "Chinese, traditional",
  "zh-Hans": "Chinese, simplified",
  fr: "French",
  de: "German",
  it: "Italian",
  es: "Spanish",
  pt: "Portuguese",
  ru: "Russian",
  sv: "Swedish",
  da: "Danish",
  no: "Norwegian",
  fi: "Finnish",
  nl: "Dutch",
  pl: "Polish",
  cs: "Czech",
  hu: "Hungarian",
  tr: "Turkish",
  fa: "Persian",
  ar: "Arabic",
  he: "Hebrew",
  hi: "Hindi",
  th: "Thai",
  vi: "Vietnamese",
  id: "Indonesian",
} as const;

export type OriginalLanguage = keyof typeof ORIGINAL_LANGUAGES;

export const ITEM_TITLE_MAX_LENGTH = 200;
export const ITEM_CREATOR_MAX_LENGTH = 200;
export const ITEM_CITY_MAX_LENGTH = 80;
/** FR-LIFE-05: one short line, not a review. */
export const ITEM_RECOMMENDATION_MAX_LENGTH = 500;

export const ITEMS_PER_PAGE = 50;

/** Fills whole rows of the public grid at three, four, and five columns. */
export const PUBLIC_ITEMS_PER_PAGE = 60;

/** Far above any real history; bounds one save. */
export const ITEM_EXPERIENCES_MAX = 50;

/**
 * One viewing. Dates are partial (ADR-0048). One without any date is still a
 * viewing: the owner saw the work and does not know when.
 */
export interface ItemExperience {
  id: string;
  startedOn: string | null;
  finishedOn: string | null;
  city: string | null;
}

/** The work at a source that an entry was filled from (ADR-0046). */
export interface ItemWork {
  source: WorkSource;
  externalId: string;
  url: string;
}

/** The fields the owner types. */
export interface ItemDetails {
  type: ContentType;
  title: string;
  originalTitle: string | null;
  originalLanguage: OriginalLanguage | null;
  creator: string | null;
  year: number | null;
  status: ItemStatus;
  /** Set for a long-running game, also after the owner left it. */
  pace: ItemPace | null;
  score: number | null;
  /** Hours played. Extra data: no order depends on it (FR-LIFE-15). */
  hours: number | null;
  /** Blank where the type has no such fact. */
  facts: ItemFacts;
  recommendation: string;
  tags: string[];
}

export interface Item extends ItemDetails {
  id: string;
  /** Every viewing, newest first; those without a date come last. */
  experiences: ItemExperience[];
  /** May name a deleted image. */
  coverId: string | null;
  /** Null for an entry typed by hand. */
  work: ItemWork | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ItemField =
  | "type"
  | "title"
  | "originalTitle"
  | "originalLanguage"
  | "creator"
  | "year"
  | "status"
  | "pace"
  | "score"
  | "hours"
  | FactField
  | "recommendation"
  | "tags";

export type ExperienceField = "startedOn" | "finishedOn" | "city";

/** One viewing as the form holds it. A blank id marks a new one. */
export type ExperienceInput = Record<ExperienceField | "id", string>;

/** Raw form input. Every field is validated by the service. */
export type ItemInput = Record<ItemField, string> & {
  experiences: ExperienceInput[];
};

export const BLANK_FACTS = Object.fromEntries(
  FACT_FIELDS.map((field) => [field, ""]),
) as ItemFacts;

/** A stored entry as the form shows it. */
export function toItemInput(item: Item): ItemInput {
  return {
    type: item.type,
    title: item.title,
    originalTitle: item.originalTitle ?? "",
    originalLanguage: item.originalLanguage ?? "",
    creator: item.creator ?? "",
    year: item.year === null ? "" : String(item.year),
    status: item.status,
    pace: item.pace ?? "",
    score: item.score === null ? "" : String(item.score),
    hours: item.hours === null ? "" : String(item.hours),
    ...item.facts,
    recommendation: item.recommendation,
    tags: item.tags.join(", "),
    experiences: item.experiences.map((experience) => ({
      id: experience.id,
      startedOn: experience.startedOn ?? "",
      finishedOn: experience.finishedOn ?? "",
      city: experience.city ?? "",
    })),
  };
}

/** Names a field of one viewing by its place in the submitted list. */
export type ExperienceErrorKey = `experiences.${number}.${ExperienceField}`;

export type ItemErrorKey = ItemField | "experiences" | ExperienceErrorKey;

export type ItemFieldErrors = Partial<Record<ItemErrorKey, string>>;

export type ItemMutationResult =
  /** `coverFailed`: the entry is saved, but not with the cover asked for. */
  | { ok: true; item: Item; coverFailed: boolean }
  | { ok: false; reason: "invalid"; fieldErrors: ItemFieldErrors }
  | { ok: false; reason: "not_found" }
  /** The entry changed after the caller last read it. Nothing was written. */
  | { ok: false; reason: "conflict" }
  /** Another entry already holds the picked work. */
  | { ok: false; reason: "listed"; itemId: string }
  /** The source could not confirm the picked work. Nothing was written. */
  | {
      ok: false;
      reason: "work_failed";
      source: WorkSource;
      failure: WorkFailure | "not_found";
    };

/**
 * How often a work was seen. A finished work counts every viewing, dated or
 * not. While one is open or planned, only the finished ones count. The dates of
 * a dropped work say when it was dropped, so it counts none (FR-LIFE-02). A
 * long-running game has periods, not times.
 */
export function timesSeen({
  status,
  pace,
  experiences: viewings,
}: {
  status: ItemStatus;
  pace: ItemPace | null;
  experiences: readonly Pick<ItemExperience, "finishedOn">[];
}): number {
  if (pace !== null) return 0;
  if (status === "DONE") return viewings.length;
  if (status === "DROPPED") return 0;
  return viewings.filter((viewing) => viewing.finishedOn !== null).length;
}

/** The permanent address of an entry (ADR-0047). */
export function itemPath(category: LifeCategory, id: string): string {
  return `/life/${category}/${id}`;
}

/** The permanent address of a collection (FR-LIFE-13). */
export function collectionPath(id: string): string {
  return `/life/lists/${id}`;
}

/** The page of one year. */
export function yearPath(year: number): string {
  return `/life/years/${year}`;
}

/** Wire form of the concurrency token: epoch milliseconds. */
export function toItemVersion(updatedAt: Date): string {
  return String(updatedAt.getTime());
}

/** Undefined for anything that is not a token, such as a forged field. */
export function fromItemVersion(raw: unknown): Date | undefined {
  return typeof raw === "string" && /^\d{1,15}$/.test(raw)
    ? new Date(Number(raw))
    : undefined;
}

export class ItemAccessDeniedError extends Error {
  constructor() {
    super("life list management requires the owner");
    this.name = "ItemAccessDeniedError";
  }
}
