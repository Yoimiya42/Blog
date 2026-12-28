import type { ContentType, LifeCategory } from "@/config/content-types";
import type { WorkFailure } from "@/lib/metadata";

export const COLLECTION_TITLE_MAX_LENGTH = 100;
export const COLLECTION_DESCRIPTION_MAX_LENGTH = 300;
export const COLLECTION_NOTE_MAX_LENGTH = 200;
/** Every work of a collection shows on one page (FR-LIFE-13). */
export const COLLECTION_ENTRIES_MAX = 100;

/** One work of a collection, in the owner's order. */
export interface CollectionEntry {
  itemId: string;
  note: string;
}

export interface Collection {
  id: string;
  /** Every work belongs to it. */
  category: LifeCategory;
  title: string;
  description: string;
  ranked: boolean;
  /** Live entries only. */
  entries: CollectionEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export type CollectionDetails = Pick<
  Collection,
  "category" | "title" | "description" | "ranked"
>;

/** A collection as the lists show it. */
export interface CollectionSummary extends CollectionDetails {
  id: string;
  /** Live entries. A collection without any is not public. */
  size: number;
}

/** A life list entry that a collection may take. */
export interface CollectionWork {
  id: string;
  type: ContentType;
  title: string;
  originalTitle: string | null;
  creator: string | null;
  year: number | null;
}

/** What pasting song links leads to (FR-LIFE-12). */
export type AddSongsResult =
  | {
      ok: true;
      /** In the order asked for: entries that existed, and new ones. */
      songs: CollectionWork[];
      /** Ids that Apple does not know. */
      missing: string[];
    }
  /** Nothing was written. */
  | { ok: false; reason: WorkFailure };

/** Raw form input. Every field is validated by the service. */
export interface CollectionInput {
  category: string;
  title: string;
  description: string;
  ranked: boolean;
  entries: CollectionEntry[];
}

export type CollectionErrorKey =
  "category" | "title" | "description" | "entries" | `entries.${number}.note`;

export type CollectionFieldErrors = Partial<Record<CollectionErrorKey, string>>;

export type CollectionMutationResult =
  | { ok: true; collection: Collection }
  | { ok: false; reason: "invalid"; fieldErrors: CollectionFieldErrors }
  | { ok: false; reason: "not_found" }
  /** Changed after the caller last read it. Nothing was written. */
  | { ok: false; reason: "conflict" };
