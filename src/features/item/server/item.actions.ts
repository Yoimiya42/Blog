"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireOwner } from "@/features/auth";
import { setFlash } from "@/lib/flash";
import { isWorkSource, WORK_SOURCES } from "@/lib/metadata";

import { FILL_FIELDS, type CoverChange, type WorkChange } from "../fill";
import {
  fromItemVersion,
  type ExperienceInput,
  type ItemField,
  type ItemFieldErrors,
  type ItemInput,
  type ItemMutationResult,
} from "../schema";
import { getItemService, type PickResult } from "./item.service";

const ADMIN_PATH = "/admin/life";

const ITEM_GONE = "Entry not found";
const ITEM_CHANGED =
  "Changed somewhere else. Your text is still here: copy it, then reload.";

export interface ItemFormState {
  fieldErrors: ItemFieldErrors;
  formError?: string;
  /** An entry that already holds the picked work. */
  listedId?: string;
}

const UNREADABLE: ItemFormState = {
  fieldErrors: {},
  formError: "Not saved. Reload the page and try again.",
};

/** The viewings travel as one JSON field. Null for a malformed one. */
function readExperiences(formData: FormData): ExperienceInput[] | null {
  let list: unknown;
  try {
    list = JSON.parse(String(formData.get("experiences")));
  } catch {
    return null;
  }
  if (!Array.isArray(list)) return null;

  return list.map((entry: unknown) => {
    const read = (name: keyof ExperienceInput) => {
      const value = (entry as Record<string, unknown> | null)?.[name];
      return typeof value === "string" ? value : "";
    };
    return {
      id: read("id"),
      startedOn: read("startedOn"),
      finishedOn: read("finishedOn"),
      city: read("city"),
    };
  });
}

/**
 * A forged request can send files or repeat a field; treat those as blank.
 * Null without a readable list of viewings: read as empty, it would delete
 * them all.
 */
function readInput(formData: FormData): ItemInput | null {
  const experiences = readExperiences(formData);
  if (!experiences) return null;

  const read = (name: ItemField) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  return {
    type: read("type"),
    title: read("title"),
    originalTitle: read("originalTitle"),
    originalLanguage: read("originalLanguage"),
    creator: read("creator"),
    year: read("year"),
    status: read("status"),
    pace: read("pace"),
    score: read("score"),
    hours: read("hours"),
    country: read("country"),
    cast: read("cast"),
    pages: read("pages"),
    length: read("length"),
    nickname: read("nickname"),
    catalogue: read("catalogue"),
    movement: read("movement"),
    performers: read("performers"),
    recommendation: read("recommendation"),
    tags: read("tags"),
    experiences,
  };
}

/**
 * The form names a picked work by source and id only. Anything malformed
 * keeps the stored link, and an unknown field name is dropped.
 */
function readWorkChange(formData: FormData): WorkChange {
  const kind = formData.get("work");
  const source = formData.get("workSource");
  const id = formData.get("workId");
  if (kind === "remove") return { kind };
  if (kind !== "pick" || !isWorkSource(source) || typeof id !== "string") {
    return { kind: "keep" };
  }

  const filled = String(formData.get("filled") ?? "").split(",");
  return {
    kind,
    source,
    id,
    filled: FILL_FIELDS.filter((field) => filled.includes(field)),
  };
}

/** Anything malformed keeps the stored cover. */
function readCoverChange(formData: FormData): CoverChange {
  const kind = formData.get("cover");
  const mediaId = formData.get("coverId");
  if (kind === "fetch" || kind === "remove") return { kind };

  return kind === "upload" && typeof mediaId === "string"
    ? { kind, mediaId }
    : { kind: "keep" };
}

/** A saved entry is public at once (FR-ADMIN-12). */
function revalidateEntries(): void {
  revalidatePath("/life", "layout");
  revalidatePath(ADMIN_PATH, "layout");
  // A save or a delete can add or drop a cover.
  revalidatePath("/admin/media");
}

function failure(
  result: Exclude<ItemMutationResult, { ok: true }>,
): ItemFormState {
  if (result.reason === "invalid") return { fieldErrors: result.fieldErrors };
  if (result.reason === "listed") {
    return {
      fieldErrors: {},
      formError: "Not saved. This work is already in the list.",
      listedId: result.itemId,
    };
  }
  if (result.reason === "work_failed") {
    const { name } = WORK_SOURCES[result.source];
    return {
      fieldErrors: {},
      formError:
        result.failure === "not_found"
          ? `Not saved. ${name} no longer has this work. Remove the link, then save.`
          : `Not saved. ${name} did not answer. Save again, or remove the link first.`,
    };
  }

  return {
    fieldErrors: {},
    formError: result.reason === "conflict" ? ITEM_CHANGED : ITEM_GONE,
  };
}

function savedMessage(saved: string, coverFailed: boolean): string {
  return coverFailed
    ? `${saved} The cover failed: open the entry to try again.`
    : saved;
}

export async function createItemAction(
  _previous: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const session = await requireOwner();
  const service = await getItemService();

  const input = readInput(formData);
  if (!input) return UNREADABLE;

  const result = await service.create(
    session,
    input,
    readWorkChange(formData),
    readCoverChange(formData),
  );
  if (!result.ok) return failure(result);

  revalidateEntries();
  await setFlash(savedMessage("Entry added.", result.coverFailed));
  redirect(ADMIN_PATH);
}

/**
 * `itemId` is bound on the client, so it is untrusted: the service decides
 * what exists. Every edit carries the version the owner opened.
 */
export async function updateItemAction(
  itemId: string,
  _previous: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const session = await requireOwner();
  const service = await getItemService();

  const ifUpdatedAt = fromItemVersion(formData.get("version"));
  if (!ifUpdatedAt) return failure({ ok: false, reason: "conflict" });

  const input = readInput(formData);
  if (!input) return UNREADABLE;

  const result = await service.update(
    session,
    itemId,
    input,
    ifUpdatedAt,
    readWorkChange(formData),
    readCoverChange(formData),
  );
  if (!result.ok) return failure(result);

  revalidateEntries();
  await setFlash(savedMessage("Entry updated.", result.coverFailed));
  redirect(ADMIN_PATH);
}

/**
 * Fills the form from a search result. The arguments come from the browser:
 * the service asks the source itself and trusts nothing but the answer.
 */
export async function pickWorkAction(
  source: string,
  workId: string,
  itemId: string | null,
): Promise<PickResult> {
  const session = await requireOwner();
  if (!isWorkSource(source)) throw new Error("unknown metadata source");

  const service = await getItemService();
  return service.pickWork(session, source, String(workId), itemId);
}

/** Adds a viewing dated today from the list, in one tap (FR-LIFE-14). */
export async function addViewingAction(
  itemId: string,
  date: string,
): Promise<{ ok: boolean; message: string }> {
  const session = await requireOwner();
  const service = await getItemService();

  const result = await service.addViewing(session, itemId, String(date));
  revalidateEntries();

  return result === "added"
    ? { ok: true, message: "Added for today." }
    : {
        ok: false,
        message:
          result === "not_found"
            ? ITEM_GONE
            : "Today is already there. Open the entry to add another.",
      };
}

/** Returns the message the list shows; the caller stays on its page. */
export async function deleteItemAction(
  itemId: string,
): Promise<{ ok: boolean; message: string }> {
  const session = await requireOwner();
  const service = await getItemService();

  const deleted = await service.remove(session, itemId);
  revalidateEntries();

  return deleted
    ? { ok: true, message: "Entry deleted." }
    : { ok: false, message: ITEM_GONE };
}
