"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireOwner } from "@/features/auth";
import { setFlash } from "@/lib/flash";

import type {
  AddSongsResult,
  CollectionEntry,
  CollectionFieldErrors,
  CollectionInput,
  CollectionMutationResult,
} from "../collection-schema";
import { fromItemVersion } from "../schema";
import { getCollectionService } from "./collection.service";

const ADMIN_PATH = "/admin/life/lists";

const GONE = "Collection not found";
const CHANGED =
  "Changed somewhere else. Your text is still here: copy it, then reload.";

export interface CollectionFormState {
  fieldErrors: CollectionFieldErrors;
  formError?: string;
}

/**
 * The works travel as one JSON field. Null for a malformed one: read as empty,
 * it would remove them all.
 */
function readEntries(formData: FormData): CollectionEntry[] | null {
  let list: unknown;
  try {
    list = JSON.parse(String(formData.get("entries")));
  } catch {
    return null;
  }
  if (!Array.isArray(list)) return null;

  return list.map((entry: unknown) => {
    const { itemId, note } = (entry ?? {}) as Record<string, unknown>;
    return {
      itemId: typeof itemId === "string" ? itemId : "",
      note: typeof note === "string" ? note : "",
    };
  });
}

function readInput(formData: FormData): CollectionInput | null {
  const entries = readEntries(formData);
  if (!entries) return null;

  const read = (name: "category" | "title" | "description") => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  return {
    category: read("category"),
    title: read("title"),
    description: read("description"),
    ranked: formData.get("ranked") === "1",
    entries,
  };
}

/** A saved collection is public at once, as an entry is. */
function revalidateCollections(): void {
  revalidatePath("/life", "layout");
  revalidatePath(ADMIN_PATH, "layout");
}

function failure(
  result: Exclude<CollectionMutationResult, { ok: true }>,
): CollectionFormState {
  if (result.reason === "invalid") return { fieldErrors: result.fieldErrors };

  return {
    fieldErrors: {},
    formError: result.reason === "conflict" ? CHANGED : GONE,
  };
}

const UNREADABLE: CollectionFormState = {
  fieldErrors: {},
  formError: "Not saved. Reload the page and try again.",
};

export async function createCollectionAction(
  _previous: CollectionFormState,
  formData: FormData,
): Promise<CollectionFormState> {
  const session = await requireOwner();
  const input = readInput(formData);
  if (!input) return UNREADABLE;

  const result = await (await getCollectionService()).create(session, input);
  if (!result.ok) return failure(result);

  revalidateCollections();
  await setFlash("Collection added.");
  redirect(ADMIN_PATH);
}

/** `id` is bound on the client, so it is untrusted: the service decides. */
export async function updateCollectionAction(
  id: string,
  _previous: CollectionFormState,
  formData: FormData,
): Promise<CollectionFormState> {
  const session = await requireOwner();
  const ifUpdatedAt = fromItemVersion(formData.get("version"));
  if (!ifUpdatedAt) return failure({ ok: false, reason: "conflict" });
  const input = readInput(formData);
  if (!input) return UNREADABLE;

  const service = await getCollectionService();
  const result = await service.update(session, id, input, ifUpdatedAt);
  if (!result.ok) return failure(result);

  revalidateCollections();
  await setFlash("Collection updated.");
  redirect(ADMIN_PATH);
}

/** Adds pasted songs to the life list, where they are public at once. */
export async function addSongsAction(ids: string[]): Promise<AddSongsResult> {
  const session = await requireOwner();
  // A forged call can send anything.
  const wanted = Array.isArray(ids) ? ids.map(String) : [];
  const result = await (await getCollectionService()).addSongs(session, wanted);
  if (result.ok) {
    revalidatePath("/life", "layout");
    revalidatePath("/admin/life", "layout");
  }

  return result;
}

/** Returns the message the page shows. The works stay in the life list. */
export async function deleteCollectionAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  const session = await requireOwner();
  const deleted = await (await getCollectionService()).remove(session, id);
  revalidateCollections();

  return deleted
    ? { ok: true, message: "Collection deleted." }
    : { ok: false, message: GONE };
}
