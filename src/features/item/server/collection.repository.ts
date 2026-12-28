import {
  typesInCategory,
  type ContentType,
  type LifeCategory,
} from "@/config/content-types";
import { getDatabase } from "@/lib/db/client";
import {
  fromEpochMilliseconds,
  placeholders,
  toEpochMilliseconds,
  type EpochMilliseconds,
} from "@/lib/db/types";

import type {
  Collection,
  CollectionDetails,
  CollectionEntry,
  CollectionSummary,
  CollectionWork,
} from "../collection-schema";

interface CollectionRow {
  id: string;
  category: string;
  title: string;
  description: string;
  ranked: number;
  created_at: EpochMilliseconds;
  updated_at: EpochMilliseconds;
}

const COLUMNS =
  "id, category, title, description, ranked, created_at, updated_at";

const SIZE = `(
  SELECT count(*) FROM collection_item
  JOIN item ON item.id = collection_item.item_id
  WHERE collection_id = collection.id AND item.deleted_at IS NULL
)`;

function toDetails(row: CollectionRow): CollectionDetails {
  return {
    // Written by the service only, which checks the list (ADR-0048).
    category: row.category as LifeCategory,
    title: row.title,
    description: row.description,
    ranked: row.ranked === 1,
  };
}

const toSummary = (row: CollectionRow & { size: number }) => ({
  id: row.id,
  ...toDetails(row),
  size: row.size,
});

interface WorkRow {
  id: string;
  type: ContentType;
  title: string;
  original_title: string | null;
  creator: string | null;
  year: number | null;
}

const WORK_COLUMNS = "id, type, title, original_title, creator, year";

function toWork({ original_title, ...work }: WorkRow): CollectionWork {
  return { ...work, originalTitle: original_title };
}

export interface NewSong {
  id: string;
  type: "SONG" | "CLASSICAL";
  title: string;
  originalTitle: string | null;
  originalLanguage: string | null;
  /** JSON of the display-only fields. */
  meta: string;
  creator: string | null;
  year: number | null;
  externalId: string;
  url: string;
}

interface Guard {
  sql: string;
  values: (string | number)[];
}

function detailValues(details: CollectionDetails) {
  return [
    details.category,
    details.title,
    details.description,
    details.ranked ? 1 : 0,
  ];
}

export function createCollectionRepository(db: D1Database) {
  /**
   * Rewrites the whole order when `guard` holds. A work that was deleted
   * meanwhile, or one of another category, is left out.
   */
  function entryReplacement(
    id: string,
    category: LifeCategory,
    entries: readonly CollectionEntry[],
    guard: Guard,
  ): D1PreparedStatement[] {
    const types = typesInCategory(category);

    return [
      db
        .prepare(
          `DELETE FROM collection_item WHERE collection_id = ? AND ${guard.sql}`,
        )
        .bind(id, ...guard.values),
      db
        .prepare(
          `INSERT INTO collection_item (collection_id, item_id, position, note)
           SELECT ?, item.id, entry.key, entry.value ->> 'note'
           FROM json_each(?) AS entry
           JOIN item ON item.id = entry.value ->> 'itemId'
           WHERE item.deleted_at IS NULL
             AND item.type IN (${placeholders(types.length)})
             AND ${guard.sql}`,
        )
        .bind(id, JSON.stringify(entries), ...types, ...guard.values),
    ];
  }

  async function findLive(id: string): Promise<Collection | null> {
    const [found, entries] = await db.batch<
      CollectionRow & { item_id: string; note: string }
    >([
      db
        .prepare(
          `SELECT ${COLUMNS} FROM collection
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .bind(id),
      db
        .prepare(
          `SELECT item_id, note FROM collection_item
           JOIN item ON item.id = collection_item.item_id
           WHERE collection_id = ? AND item.deleted_at IS NULL
           ORDER BY position`,
        )
        .bind(id),
    ]);
    const [row] = found.results;
    if (!row) return null;

    return {
      id: row.id,
      ...toDetails(row),
      entries: entries.results.map(({ item_id, note }) => ({
        itemId: item_id,
        note,
      })),
      createdAt: fromEpochMilliseconds(row.created_at),
      updatedAt: fromEpochMilliseconds(row.updated_at),
    };
  }

  return {
    findById: findLive,

    async insert(
      id: string,
      details: CollectionDetails,
      entries: readonly CollectionEntry[],
      now: Date,
    ): Promise<Collection> {
      const timestamp = toEpochMilliseconds(now);
      await db.batch([
        db
          .prepare(
            `INSERT INTO collection
               (id, category, title, description, ranked, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(id, ...detailValues(details), timestamp, timestamp),
        ...entryReplacement(id, details.category, entries, {
          sql: "1",
          values: [],
        }),
      ]);

      const created = await findLive(id);
      if (!created) throw new Error("collection insert returned no row");
      return created;
    },

    /**
     * Returns null when the collection does not exist, is deleted, or no longer
     * has the `updatedAt` the caller read; in that case nothing changes.
     */
    async update(
      id: string,
      details: CollectionDetails,
      entries: readonly CollectionEntry[],
      now: Date,
      ifUpdatedAt: Date,
    ): Promise<Collection | null> {
      const filter = "id = ? AND deleted_at IS NULL AND updated_at = ?";
      const filterValues = [id, toEpochMilliseconds(ifUpdatedAt)];
      // The collection itself is written last, so every statement tests the
      // same row and all of them apply or none does.
      const guard = {
        sql: `EXISTS (SELECT 1 FROM collection WHERE ${filter})`,
        values: filterValues,
      };
      const results = await db.batch<{ id: string }>([
        ...entryReplacement(id, details.category, entries, guard),
        db
          .prepare(
            `UPDATE collection SET
               category = ?, title = ?, description = ?, ranked = ?,
               updated_at = max(?, updated_at + 1)
             WHERE ${filter}
             RETURNING id`,
          )
          .bind(
            ...detailValues(details),
            toEpochMilliseconds(now),
            ...filterValues,
          ),
      ]);

      return results.at(-1)?.results[0] ? findLive(id) : null;
    },

    /** Every live collection, last changed first. */
    async list(): Promise<CollectionSummary[]> {
      const { results } = await db
        .prepare(
          `SELECT ${COLUMNS}, ${SIZE} AS size FROM collection
           WHERE deleted_at IS NULL
           ORDER BY updated_at DESC, id DESC`,
        )
        .all<CollectionRow & { size: number }>();

      return results.map(toSummary);
    },

    /** Collections of a category that show at least one work, newest first. */
    async listPublic(
      category: LifeCategory,
    ): Promise<Pick<CollectionSummary, "id" | "title">[]> {
      const { results } = await db
        .prepare(
          `SELECT id, title FROM collection
           WHERE deleted_at IS NULL AND category = ? AND ${SIZE} > 0
           ORDER BY created_at DESC, id DESC`,
        )
        .bind(category)
        .all<{ id: string; title: string }>();

      return results;
    },

    /** Every live entry, by title, for the picker. */
    async listWorks(): Promise<CollectionWork[]> {
      const { results } = await db
        .prepare(
          `SELECT ${WORK_COLUMNS} FROM item
           WHERE deleted_at IS NULL
           ORDER BY title, year`,
        )
        .all<WorkRow>();

      return results.map(toWork);
    },

    /** Live entries by their id at Apple. */
    async listSongs(
      externalIds: readonly string[],
    ): Promise<Map<string, CollectionWork>> {
      const { results } = await db
        .prepare(
          `SELECT external_id, ${WORK_COLUMNS} FROM item
           WHERE source = 'APPLE' AND deleted_at IS NULL
             AND external_id IN (SELECT value FROM json_each(?))`,
        )
        .bind(JSON.stringify(externalIds))
        .all<WorkRow & { external_id: string }>();

      return new Map(
        results.map(({ external_id, ...row }) => [external_id, toWork(row)]),
      );
    },

    /**
     * Adds songs as finished entries, in one statement for all of them. One
     * that another tab has added meanwhile is left alone.
     */
    async insertSongs(songs: readonly NewSong[], now: Date): Promise<void> {
      const timestamp = toEpochMilliseconds(now);
      await db
        .prepare(
          `INSERT INTO item (
             id, type, title, original_title, original_language, creator,
             year, status, meta, source, external_id, external_url,
             created_at, updated_at
           )
           SELECT value ->> 'id', value ->> 'type', value ->> 'title',
             value ->> 'originalTitle', value ->> 'originalLanguage',
             value ->> 'creator', value ->> 'year', 'DONE',
             json_patch('{}', value ->> 'meta'), 'APPLE',
             value ->> 'externalId', value ->> 'url', ?1, ?1
           FROM json_each(?2)
           WHERE true
           ON CONFLICT DO NOTHING`,
        )
        .bind(timestamp, JSON.stringify(songs))
        .run();
    },

    /** Returns false when it does not exist or is already deleted. */
    async softDelete(id: string, now: Date): Promise<boolean> {
      const timestamp = toEpochMilliseconds(now);
      const result = await db
        .prepare(
          `UPDATE collection
           SET deleted_at = ?, updated_at = max(?, updated_at + 1)
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .bind(timestamp, timestamp, id)
        .run();

      return result.meta.changes > 0;
    },
  };
}

export type CollectionRepository = ReturnType<
  typeof createCollectionRepository
>;

export async function getCollectionRepository(): Promise<CollectionRepository> {
  return createCollectionRepository(await getDatabase());
}
