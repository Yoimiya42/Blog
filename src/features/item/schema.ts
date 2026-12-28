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

/** One viewing. Dates are partial (ADR-0048). */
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
  score: number | null;
  recommendation: string;
  tags: string[];
}

export interface Item extends ItemDetails {
  id: string;
  /** The first viewing. Null until a date or a city is known. */
  experience: ItemExperience | null;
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
  | "score"
  | "recommendation"
  | "tags"
  | "startedOn"
  | "finishedOn"
  | "city";

/** Raw form input. Every field is validated by the service. */
export type ItemInput = Record<ItemField, string>;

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
    score: item.score === null ? "" : String(item.score),
    recommendation: item.recommendation,
    tags: item.tags.join(", "),
    startedOn: item.experience?.startedOn ?? "",
    finishedOn: item.experience?.finishedOn ?? "",
    city: item.experience?.city ?? "",
  };
}

export type ItemFieldErrors = Partial<Record<ItemField, string>>;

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

/** The permanent address of an entry (ADR-0047). */
export function itemPath(category: LifeCategory, id: string): string {
  return `/life/${category}/${id}`;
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
