"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireOwner } from "@/features/auth";
import { setFlash } from "@/lib/flash";

import {
  fromItemVersion,
  type ItemField,
  type ItemFieldErrors,
  type ItemInput,
  type ItemMutationResult,
} from "../schema";
import { getItemService } from "./item.service";

const ADMIN_PATH = "/admin/life";

const ITEM_GONE = "Entry not found";
const ITEM_CHANGED =
  "Changed somewhere else. Your text is still here: copy it, then reload.";

export interface ItemFormState {
  fieldErrors: ItemFieldErrors;
  formError?: string;
}

/** A forged request can send files or repeat a field; treat those as blank. */
function readInput(formData: FormData): ItemInput {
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
    score: read("score"),
    recommendation: read("recommendation"),
    tags: read("tags"),
    startedOn: read("startedOn"),
    finishedOn: read("finishedOn"),
    city: read("city"),
  };
}

/** A saved entry is public at once (FR-ADMIN-12). */
function revalidateEntries(): void {
  revalidatePath("/life", "layout");
  revalidatePath(ADMIN_PATH, "layout");
}

function failure(
  result: Exclude<ItemMutationResult, { ok: true }>,
): ItemFormState {
  if (result.reason === "invalid") return { fieldErrors: result.fieldErrors };

  return {
    fieldErrors: {},
    formError: result.reason === "conflict" ? ITEM_CHANGED : ITEM_GONE,
  };
}

export async function createItemAction(
  _previous: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const session = await requireOwner();
  const service = await getItemService();

  const result = await service.create(session, readInput(formData));
  if (!result.ok) return failure(result);

  revalidateEntries();
  await setFlash("Entry added.");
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

  const result = await service.update(
    session,
    itemId,
    readInput(formData),
    ifUpdatedAt,
  );
  if (!result.ok) return failure(result);

  revalidateEntries();
  await setFlash("Entry updated.");
  redirect(ADMIN_PATH);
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
