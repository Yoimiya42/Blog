import type { Work, WorkSource } from "@/lib/metadata";

import {
  ITEM_CREATOR_MAX_LENGTH,
  ITEM_TITLE_MAX_LENGTH,
  ORIGINAL_LANGUAGES,
  type ItemInput,
} from "./schema";

/** The fields a source can fill. The others belong to the owner. */
export const FILL_FIELDS = [
  "type",
  "title",
  "originalTitle",
  "originalLanguage",
  "creator",
  "year",
] as const;

export type FillField = (typeof FILL_FIELDS)[number];

export type ItemFill = Pick<ItemInput, FillField>;

/** What a save does with the link between an entry and its work. */
export type WorkChange =
  | { kind: "keep" }
  | { kind: "remove" }
  | {
      kind: "pick";
      source: WorkSource;
      id: string;
      /** Fields the owner left as the source filled them. */
      filled: FillField[];
    };

/** What a save does with the cover of an entry. */
export type CoverChange =
  /** Keeps a cover, or takes one from a newly picked work. */
  | { kind: "keep" }
  /** Downloads the work's cover again. */
  | { kind: "fetch" }
  | { kind: "remove" }
  /** An image that the form has already uploaded as a cover. */
  | { kind: "upload"; mediaId: string };

/** Cuts by character, so an emoji is never halved. */
function clip(text: string, max: number): string {
  return [...text].slice(0, max).join("").trimEnd();
}

export function toFill(work: Work): ItemFill {
  // Without a language the form would refuse the title (ADR-0047).
  const original =
    work.originalTitle !== null &&
    work.originalLanguage !== null &&
    Object.hasOwn(ORIGINAL_LANGUAGES, work.originalLanguage)
      ? { title: work.originalTitle, language: work.originalLanguage }
      : { title: "", language: "" };

  return {
    type: work.type,
    title: clip(work.title, ITEM_TITLE_MAX_LENGTH),
    originalTitle: clip(original.title, ITEM_TITLE_MAX_LENGTH),
    originalLanguage: original.language,
    creator: clip(work.creator ?? "", ITEM_CREATOR_MAX_LENGTH),
    year: work.year === null ? "" : String(work.year),
  };
}

/**
 * Puts a work into the form. Only two kinds of field change: empty ones, and
 * those that still hold what an earlier pick put there. Returns the filled
 * fields, for the next pick and for the save.
 */
export function applyFill(
  values: ItemInput,
  fill: ItemFill,
  previous: Partial<ItemFill>,
): { values: ItemInput; filled: Partial<ItemFill> } {
  const isFree = (field: FillField) =>
    values[field] === "" || values[field] === previous[field];
  // A title and its language belong together.
  const originalIsFree = isFree("originalTitle") && isFree("originalLanguage");
  const filled: Partial<ItemFill> = {};

  for (const field of FILL_FIELDS) {
    const isOriginal =
      field === "originalTitle" || field === "originalLanguage";
    if (isOriginal ? originalIsFree : isFree(field)) {
      filled[field] = fill[field];
    }
  }

  return { values: { ...values, ...filled }, filled };
}

/** The filled fields that the owner has not changed since. */
export function untouchedFields(
  values: ItemInput,
  filled: Partial<ItemFill>,
): FillField[] {
  return FILL_FIELDS.filter((field) => values[field] === filled[field]);
}
