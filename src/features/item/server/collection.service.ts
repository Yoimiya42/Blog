import { lifeCategories, type LifeCategory } from "@/config/content-types";

import { SONGS_PER_LOOKUP, type lookUpSongs } from "@/lib/metadata";

import {
  COLLECTION_DESCRIPTION_MAX_LENGTH,
  COLLECTION_ENTRIES_MAX,
  COLLECTION_NOTE_MAX_LENGTH,
  COLLECTION_TITLE_MAX_LENGTH,
  type AddSongsResult,
  type Collection,
  type CollectionDetails,
  type CollectionEntry,
  type CollectionErrorKey,
  type CollectionFieldErrors,
  type CollectionInput,
  type CollectionMutationResult,
  type CollectionSummary,
  type CollectionWork,
} from "../collection-schema";
import { toFill } from "../fill";
import { BLANK_PROGRAMME, ItemAccessDeniedError } from "../schema";
import type { CollectionRepository } from "./collection.repository";
import { toMetaPatch } from "./meta";
import { newItemId, type ItemActor } from "./item.service";

type Parsed =
  | { ok: true; details: CollectionDetails; entries: CollectionEntry[] }
  | { ok: false; reason: "invalid"; fieldErrors: CollectionFieldErrors };

function parse(input: CollectionInput): Parsed {
  const fieldErrors: CollectionFieldErrors = {};

  function readLine(key: CollectionErrorKey, max: number, raw: string): string {
    const text = raw.replace(/\s+/gu, " ").trim();
    if ([...text].length > max) fieldErrors[key] = `Max ${max} characters`;
    return text;
  }

  if (!Object.hasOwn(lifeCategories, input.category)) {
    fieldErrors.category = "Pick a category";
  }
  const title = readLine("title", COLLECTION_TITLE_MAX_LENGTH, input.title);
  if (title === "") fieldErrors.title = "Enter a title";
  const description = readLine(
    "description",
    COLLECTION_DESCRIPTION_MAX_LENGTH,
    input.description,
  );

  const seen = new Set<string>();
  const entries = input.entries.flatMap(({ itemId, note }, index) => {
    const line = readLine(
      `entries.${index}.note`,
      COLLECTION_NOTE_MAX_LENGTH,
      note,
    );
    // A work appears once in a collection (ADR-0048).
    if (seen.has(itemId)) return [];
    seen.add(itemId);
    return [{ itemId, note: line }];
  });
  if (entries.length > COLLECTION_ENTRIES_MAX) {
    fieldErrors.entries = `Max ${COLLECTION_ENTRIES_MAX} works`;
  }

  return Object.keys(fieldErrors).length > 0
    ? { ok: false, reason: "invalid", fieldErrors }
    : {
        ok: true,
        details: {
          category: input.category as LifeCategory,
          title,
          description,
          ranked: input.ranked,
        },
        entries,
      };
}

interface CollectionServiceDependencies {
  collections: CollectionRepository;
  lookUpSongs: (ids: string[]) => ReturnType<typeof lookUpSongs>;
  /** The auth module owns the owner rule; the service only applies it. */
  isOwner: (actor: ItemActor) => boolean;
  now?: () => Date;
  newId?: () => string;
}

/** Owner operations on collections (FR-ADMIN-34). */
export function createCollectionService({
  collections,
  lookUpSongs,
  isOwner,
  now = () => new Date(),
  newId = newItemId,
}: CollectionServiceDependencies) {
  // Checked in every method, not only at the route, as in the item service.
  function assertOwner(actor: ItemActor): void {
    if (!isOwner(actor)) throw new ItemAccessDeniedError();
  }

  return {
    async list(actor: ItemActor): Promise<CollectionSummary[]> {
      assertOwner(actor);
      return collections.list();
    },

    async get(actor: ItemActor, id: string): Promise<Collection | null> {
      assertOwner(actor);
      return collections.findById(id);
    },

    async listWorks(actor: ItemActor): Promise<CollectionWork[]> {
      assertOwner(actor);
      return collections.listWorks();
    },

    /**
     * Turns Apple ids into entries (FR-LIFE-12): known songs are reused, the
     * others are added with the facts that Apple gives. The ids come from the
     * browser; nothing else is taken from it.
     */
    async addSongs(actor: ItemActor, ids: string[]): Promise<AddSongsResult> {
      assertOwner(actor);
      const wanted = [...new Set(ids)].slice(0, SONGS_PER_LOOKUP);
      let known = await collections.listSongs(wanted);
      const unknown = wanted.filter((id) => !known.has(id));

      if (unknown.length > 0) {
        const answer = await lookUpSongs(unknown);
        if (!answer.ok) return answer;
        if (answer.songs.size > 0) {
          await collections.insertSongs(
            [...answer.songs.values()].map((song) => {
              const fill = toFill(song);
              return {
                id: newId(),
                type: song.type === "CLASSICAL" ? "CLASSICAL" : "SONG",
                title: fill.title,
                originalTitle: fill.originalTitle || null,
                originalLanguage: fill.originalLanguage || null,
                creator: fill.creator || null,
                year: fill.year === "" ? null : Number(fill.year),
                meta: toMetaPatch({
                  hours: null,
                  programme: { ...BLANK_PROGRAMME, ...fill },
                }),
                externalId: song.id,
                url: song.url,
              };
            }),
            now(),
          );
          known = await collections.listSongs(wanted);
        }
      }

      return {
        ok: true,
        songs: wanted.flatMap((id) => known.get(id) ?? []),
        missing: wanted.filter((id) => !known.has(id)),
      };
    },

    async create(
      actor: ItemActor,
      input: CollectionInput,
    ): Promise<CollectionMutationResult> {
      assertOwner(actor);
      const parsed = parse(input);
      if (!parsed.ok) return parsed;

      return {
        ok: true,
        collection: await collections.insert(
          newId(),
          parsed.details,
          parsed.entries,
          now(),
        ),
      };
    },

    /** Every edit is conditional on the version the owner last read. */
    async update(
      actor: ItemActor,
      id: string,
      input: CollectionInput,
      ifUpdatedAt: Date,
    ): Promise<CollectionMutationResult> {
      assertOwner(actor);
      const parsed = parse(input);
      if (!parsed.ok) return parsed;

      const collection = await collections.update(
        id,
        parsed.details,
        parsed.entries,
        now(),
        ifUpdatedAt,
      );
      if (collection) return { ok: true, collection };

      return {
        ok: false,
        reason: (await collections.findById(id)) ? "conflict" : "not_found",
      };
    },

    /** Returns false when the collection was already gone. */
    async remove(actor: ItemActor, id: string): Promise<boolean> {
      assertOwner(actor);
      return collections.softDelete(id, now());
    },
  };
}

export type CollectionService = ReturnType<typeof createCollectionService>;

export async function getCollectionService(): Promise<CollectionService> {
  // Loaded lazily, as in `getItemService`.
  const [{ getCollectionRepository }, { isOwnerSession }, { lookUpSongs }] =
    await Promise.all([
      import("./collection.repository"),
      import("@/features/auth"),
      import("@/lib/metadata"),
    ]);

  return createCollectionService({
    collections: await getCollectionRepository(),
    lookUpSongs: (ids) => lookUpSongs(ids),
    isOwner: isOwnerSession,
  });
}
