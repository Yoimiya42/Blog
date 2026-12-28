import { contentTypes } from "@/config/content-types";
import { readLocalCopy } from "@/lib/local-copy";
import { isWorkSource } from "@/lib/metadata";

import type { ItemFill } from "../fill";
import type { ItemField, ItemInput, ItemWork } from "../schema";
import { toExperienceInputs, type ViewingRow } from "../viewing-rows";
import type { CoverChoice } from "./cover-field";

/** What the entry form keeps on this device until it is saved (ADR-0051). */
export interface ItemDraft {
  /** A field added by a later release is missing here. */
  values: Partial<Record<ItemField, string>>;
  rows: Omit<ViewingRow, "key">[];
  work: ItemWork | null;
  workChange: "keep" | "pick" | "remove";
  filled: Partial<ItemFill>;
  /** A chosen file cannot be stored; only the choice is. */
  cover: CoverChoice["kind"];
}

/** Leaves out what the page gives a row, and the viewings held as rows. */
export function toDraft({
  values,
  rows,
  cover,
  ...rest
}: Omit<ItemDraft, "values" | "rows" | "cover"> & {
  values: ItemInput;
  rows: readonly ViewingRow[];
  cover: CoverChoice;
}): ItemDraft {
  return {
    values: Object.fromEntries(
      Object.entries(values).filter(([field]) => field !== "experiences"),
    ),
    rows: rows.map((row) => ({
      ...toExperienceInputs([row])[0],
      dates: row.dates,
      isOffered: row.isOffered,
    })),
    cover: cover.kind,
    ...rest,
  };
}

/** The server's side of the comparison. */
export interface StoredItem {
  values: ItemInput;
  work: ItemWork | null;
}

export const itemCopyKey = (itemId?: string) => `item:${itemId ?? "new"}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const holdsStrings = (value: unknown): value is Record<string, string> =>
  isRecord(value) &&
  Object.values(value).every((entry) => typeof entry === "string");

function isRow(value: unknown): boolean {
  return (
    isRecord(value) &&
    ["id", "startedOn", "finishedOn", "city"].every(
      (name) => typeof value[name] === "string",
    ) &&
    Array.isArray(value.dates) &&
    value.dates.every((date) =>
      ["startedOn", "finishedOn"].includes(String(date)),
    )
  );
}

function isItemDraft(value: unknown): value is ItemDraft {
  if (!isRecord(value)) return false;
  const { values, rows, work, workChange, filled, cover } = value;

  return (
    holdsStrings(values) &&
    // The form has no control for a type it does not know.
    (values.type === undefined || Object.hasOwn(contentTypes, values.type)) &&
    Array.isArray(rows) &&
    rows.every(isRow) &&
    (work === null || (holdsStrings(work) && isWorkSource(work.source))) &&
    ["keep", "pick", "remove"].includes(String(workChange)) &&
    holdsStrings(filled) &&
    ["keep", "fetch", "remove", "upload"].includes(String(cover))
  );
}

export function readItemCopy(itemId?: string) {
  return readLocalCopy(itemCopyKey(itemId), isItemDraft);
}

/** Viewings without their ids: a save gives a new one its id. */
function viewingText(rows: readonly ItemDraft["rows"][number][]): string {
  return JSON.stringify(
    rows.map(({ startedOn, finishedOn, city }) => [
      startedOn,
      finishedOn,
      city,
    ]),
  );
}

/**
 * True when saving the draft would change nothing. `isNewer` says the server
 * was saved after the draft began: a cover choice then tells nothing, because
 * that save may have carried it out.
 */
export function isDraftStored(
  draft: ItemDraft,
  stored: StoredItem,
  storedRows: readonly ViewingRow[],
  isNewer: boolean,
): boolean {
  const sameWork =
    draft.workChange === "keep" ||
    (draft.workChange === "remove"
      ? stored.work === null
      : draft.work?.source === stored.work?.source &&
        draft.work?.externalId === stored.work?.externalId);

  return (
    Object.entries(draft.values).every(
      ([field, text]) =>
        stored.values[field as ItemField] === text ||
        // A type that follows the search is no choice of the owner.
        (field === "type" && text === draft.filled.type),
    ) &&
    viewingText(draft.rows) === viewingText(storedRows) &&
    sameWork &&
    (isNewer || draft.cover === "keep")
  );
}

/** What the version dialog shows of an entry. */
export function draftText(values: ItemDraft["values"]): string {
  return [
    values.title,
    values.score ? `${values.score}/10` : "",
    values.recommendation,
  ]
    .filter(Boolean)
    .join(" · ");
}
