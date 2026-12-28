import type { ContentType } from "@/config/content-types";
import { getDatabase } from "@/lib/db/client";
import {
  placeholders,
  fromEpochMilliseconds,
  toEpochMilliseconds,
  type EpochMilliseconds,
} from "@/lib/db/types";
import type { WorkSource } from "@/lib/metadata";

import type { ItemFilter, ItemOrder } from "../list-query";
import {
  ITEM_EXPERIENCES_MAX,
  ITEM_STATUSES,
  type Item,
  type ItemDetails,
  type ItemExperience,
  type ItemPace,
  type ItemStatus,
  type ItemWork,
  type OriginalLanguage,
} from "../schema";
import { readMeta, toMetaPatch } from "./meta";

interface ItemRow {
  id: string;
  type: string;
  title: string;
  original_title: string | null;
  original_language: string | null;
  creator: string | null;
  year: number | null;
  status: string;
  pace: string | null;
  score: number | null;
  meta: string;
  recommendation: string;
  cover_id: string | null;
  source: string | null;
  external_id: string | null;
  external_url: string | null;
  /** JSON array of tag names in position order. */
  tags: string;
  /** JSON array of the viewings, newest first. */
  experiences: string;
  created_at: EpochMilliseconds;
  updated_at: EpochMilliseconds;
}

// One query per page: tags and viewings come back as JSON.
const ITEM_COLUMNS = `id, type, title, original_title, original_language,
  creator, year, status, pace, score, meta, recommendation, cover_id, source, external_id,
  external_url, created_at, updated_at,
  (SELECT json_group_array(value) FROM (
     SELECT value FROM item_facet
     WHERE item_id = item.id AND facet = 'TAG'
     ORDER BY position
   )) AS tags,
  (SELECT json_group_array(json_object(
     'id', id, 'startedOn', started_on, 'finishedOn', finished_on, 'city', city
   )) FROM (
     SELECT * FROM item_experience
     WHERE item_id = item.id
     ORDER BY coalesce(finished_on, started_on) DESC, created_at DESC,
       rowid DESC
   )) AS experiences`;

// `instr` instead of LIKE: D1 refuses a LIKE pattern above 50 bytes, about 16
// Chinese characters, and a typed `%` must match itself.
const MATCHES_TITLE = `(?1 = ''
  OR instr(lower(title), lower(?1)) > 0
  OR instr(lower(original_title), lower(?1)) > 0)`;

/** Goes before the finish date, which settles every tie. */
const SORT_COLUMNS: Record<ItemOrder, string> = {
  finished: "",
  // The order of `loveWeight`: the score, then hours up to 500. A game without
  // comparable hours counts as 21.4, which earns half the bonus. What has no
  // place on the board comes last.
  love: `CASE WHEN status <> 'WISHLIST' THEN score END DESC,
    CASE WHEN meta ->> 'hours' IS NULL OR pace IS NOT NULL THEN 21.4
      ELSE min(meta ->> 'hours', 500) END DESC, `,
  score: "score DESC, ",
  year: "year DESC, ",
};

export interface ItemFilterValues {
  types: ContentType[];
  statuses: ItemStatus[];
  /** Newest first. */
  years: number[];
  /** Whether some entry has no year, so that even one year tells apart. */
  lacksYear: boolean;
  tags: string[];
}

const NO_FILTER: ItemFilter = {
  type: null,
  status: null,
  year: null,
  tag: null,
};

/** The live entries of some types, narrowed by a filter. */
function matching(
  types: readonly ContentType[],
  { type, status, year, tag }: ItemFilter = NO_FILTER,
): Guard {
  const terms = [
    `deleted_at IS NULL AND type IN (${placeholders(types.length)})`,
  ];
  const values: Guard["values"] = [...types];
  const add = (term: string, value: string | number | null) => {
    if (value === null) return;
    terms.push(term);
    values.push(value);
  };
  add("type = ?", type);
  add("status = ?", status);
  add("year = ?", year);
  add(
    "id IN (SELECT item_id FROM item_facet WHERE facet = 'TAG' AND value = ?)",
    tag,
  );

  return { sql: terms.join(" AND "), values };
}

function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    // Written by the service only, which checks these lists (ADR-0048).
    type: row.type as ContentType,
    title: row.title,
    originalTitle: row.original_title,
    originalLanguage: row.original_language as OriginalLanguage | null,
    creator: row.creator,
    year: row.year,
    status: row.status as ItemStatus,
    pace: row.pace as ItemPace | null,
    score: row.score,
    ...readMeta(row.meta),
    recommendation: row.recommendation,
    coverId: row.cover_id,
    // The three are always written together.
    work:
      row.source === null
        ? null
        : {
            source: row.source as WorkSource,
            externalId: row.external_id!,
            url: row.external_url!,
          },
    tags: JSON.parse(row.tags) as string[],
    experiences: JSON.parse(row.experiences) as ItemExperience[],
    createdAt: fromEpochMilliseconds(row.created_at),
    updatedAt: fromEpochMilliseconds(row.updated_at),
  };
}

interface Guard {
  sql: string;
  values: (string | number)[];
}

const ALWAYS: Guard = { sql: "1", values: [] };

function detailValues(details: ItemDetails) {
  return [
    details.type,
    details.title,
    details.originalTitle,
    details.originalLanguage,
    details.creator,
    details.year,
    details.status,
    details.pace,
    details.score,
    details.recommendation,
    toMetaPatch(details),
  ];
}

function workValues(work: ItemWork | null) {
  return [work?.source ?? null, work?.externalId ?? null, work?.url ?? null];
}

export function createItemRepository(db: D1Database) {
  /** Replaces the tags when `guard` holds. Other facets stay. */
  function tagReplacement(
    itemId: string,
    tags: readonly string[],
    guard: Guard,
  ): D1PreparedStatement[] {
    const statements = [
      db
        .prepare(
          `DELETE FROM item_facet
           WHERE item_id = ? AND facet = 'TAG' AND ${guard.sql}`,
        )
        .bind(itemId, ...guard.values),
    ];
    if (tags.length > 0) {
      statements.push(
        db
          .prepare(
            `INSERT INTO item_facet (item_id, facet, value, position)
             SELECT column1, 'TAG', column2, column3
             FROM (VALUES ${tags.map(() => "(?, ?, ?)").join(", ")})
             WHERE ${guard.sql}`,
          )
          .bind(
            ...tags.flatMap((tag, position) => [itemId, tag, position]),
            ...guard.values,
          ),
      );
    }

    return statements;
  }

  /**
   * Makes the viewings of an entry equal to `experiences` when `guard` holds.
   * One statement each for all of them: Workers Free allows 50 queries per
   * request. The newest is written last, so it wins a tie in the order.
   */
  function experienceReplacement(
    itemId: string,
    experiences: readonly ItemExperience[],
    timestamp: EpochMilliseconds,
    guard: Guard,
  ): D1PreparedStatement[] {
    const list = JSON.stringify(experiences.toReversed());

    return [
      db
        .prepare(
          `DELETE FROM item_experience
           WHERE item_id = ? AND ${guard.sql}
             AND id NOT IN (SELECT value ->> 'id' FROM json_each(?))`,
        )
        .bind(itemId, ...guard.values, list),
      db
        .prepare(
          `INSERT INTO item_experience
             (id, item_id, started_on, finished_on, city, created_at)
           SELECT value ->> 'id', ?, value ->> 'startedOn',
             value ->> 'finishedOn', value ->> 'city', ?
           FROM json_each(?)
           WHERE ${guard.sql}
           ON CONFLICT (id) DO UPDATE SET
             started_on = excluded.started_on,
             finished_on = excluded.finished_on,
             city = excluded.city`,
        )
        .bind(itemId, timestamp, list, ...guard.values),
    ];
  }

  async function findLive(id: string): Promise<Item | null> {
    const row = await db
      .prepare(
        `SELECT ${ITEM_COLUMNS} FROM item WHERE id = ? AND deleted_at IS NULL`,
      )
      .bind(id)
      .first<ItemRow>();

    return row ? toItem(row) : null;
  }

  return {
    /** The entry, its tags, and its viewings are written in one batch. */
    async insert(
      id: string,
      details: ItemDetails,
      experiences: readonly ItemExperience[],
      work: ItemWork | null,
      now: Date,
    ): Promise<Item> {
      const timestamp = toEpochMilliseconds(now);
      await db.batch([
        db
          .prepare(
            `INSERT INTO item (
               id, type, title, original_title, original_language, creator,
               year, status, pace, score, recommendation, meta, source,
               external_id, external_url, created_at, updated_at
             ) VALUES (
               ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, json_patch('{}', ?), ?, ?, ?,
               ?, ?
             )`,
          )
          .bind(
            id,
            ...detailValues(details),
            ...workValues(work),
            timestamp,
            timestamp,
          ),
        ...tagReplacement(id, details.tags, ALWAYS),
        ...experienceReplacement(id, experiences, timestamp, ALWAYS),
      ]);

      const created = await findLive(id);
      if (!created) throw new Error("item insert returned no row");

      return created;
    },

    /**
     * Replaces the typed fields, the tags, and the viewings. Returns null when
     * the entry does not exist, is deleted, or no longer has the `updatedAt`
     * the caller read; in that case nothing changes.
     */
    async update(
      id: string,
      change: {
        details: ItemDetails;
        experiences: readonly ItemExperience[];
        /** Left out to keep the stored one. */
        work?: ItemWork | null;
      },
      now: Date,
      ifUpdatedAt: Date,
    ): Promise<Item | null> {
      const timestamp = toEpochMilliseconds(now);
      const filter = "id = ? AND deleted_at IS NULL AND updated_at = ?";
      const filterValues = [id, toEpochMilliseconds(ifUpdatedAt)];
      // The entry itself is written last, so every statement tests the same
      // row and all of them apply or none does.
      const guard = {
        sql: `EXISTS (SELECT 1 FROM item WHERE ${filter})`,
        values: filterValues,
      };

      const statements = tagReplacement(id, change.details.tags, guard);
      statements.push(
        ...experienceReplacement(id, change.experiences, timestamp, guard),
      );
      statements.push(
        db
          .prepare(
            // Strictly increasing, so the token changes even when two writes
            // land in the same millisecond.
            `UPDATE item SET
               type = ?, title = ?, original_title = ?, original_language = ?,
               creator = ?, year = ?, status = ?, pace = ?, score = ?,
               recommendation = ?, meta = json_patch(meta, ?),
               ${change.work === undefined ? "" : "source = ?, external_id = ?, external_url = ?,"}
               updated_at = max(?, updated_at + 1)
             WHERE ${filter}
             RETURNING id`,
          )
          .bind(
            ...detailValues(change.details),
            ...(change.work === undefined ? [] : workValues(change.work)),
            timestamp,
            ...filterValues,
          ),
      );

      const results = await db.batch<{ id: string }>(statements);
      if (!results.at(-1)?.results[0]) return null;

      return findLive(id);
    },

    findById: findLive,

    /** Live entries among `ids`, in no particular order. */
    async listByIds(ids: readonly string[]): Promise<Item[]> {
      const { results } = await db
        .prepare(
          `SELECT ${ITEM_COLUMNS} FROM item
           WHERE id IN (SELECT value FROM json_each(?))
             AND deleted_at IS NULL`,
        )
        .bind(JSON.stringify(ids))
        .all<ItemRow>();

      return results.map(toItem);
    },

    /** The live entry filled from this work. There is at most one. */
    async findIdByWork(
      source: WorkSource,
      externalId: string,
    ): Promise<string | null> {
      const row = await db
        .prepare(
          `SELECT id FROM item
           WHERE source = ? AND external_id = ? AND deleted_at IS NULL`,
        )
        .bind(source, externalId)
        .first<{ id: string }>();

      return row?.id ?? null;
    },

    /** Live entries whose title or original title holds `query`. */
    async list(query: string, limit: number, offset: number): Promise<Item[]> {
      const { results } = await db
        .prepare(
          `SELECT ${ITEM_COLUMNS} FROM item
           WHERE deleted_at IS NULL AND ${MATCHES_TITLE}
           ORDER BY updated_at DESC, id DESC
           LIMIT ?2 OFFSET ?3`,
        )
        .bind(query, limit, offset)
        .all<ItemRow>();

      return results.map(toItem);
    },

    async count(query: string): Promise<number> {
      const row = await db
        .prepare(
          `SELECT count(*) AS total FROM item
           WHERE deleted_at IS NULL AND ${MATCHES_TITLE}`,
        )
        .bind(query)
        .first<{ total: number }>();

      return row?.total ?? 0;
    },

    /**
     * Live entries of these types that pass the filter. Every order is
     * descending, so entries without the value come last. Dates sort as text:
     * a less precise one comes after the precise ones of its period
     * (ADR-0048).
     */
    async listByTypes(
      types: readonly ContentType[],
      filter: ItemFilter,
      sort: ItemOrder,
      limit: number,
      offset: number,
    ): Promise<Item[]> {
      const { sql, values } = matching(types, filter);
      const { results } = await db
        .prepare(
          `SELECT ${ITEM_COLUMNS} FROM item
           WHERE ${sql}
           ORDER BY ${SORT_COLUMNS[sort]}(
             SELECT max(finished_on) FROM item_experience
             WHERE item_id = item.id
           ) DESC, created_at DESC, id DESC
           LIMIT ? OFFSET ?`,
        )
        .bind(...values, limit, offset)
        .all<ItemRow>();

      return results.map(toItem);
    },

    /**
     * What the owner is at now, latest begun first. A game played now and then
     * is not part of it, and must not take the place of another entry.
     */
    async listCurrent(limit: number): Promise<Item[]> {
      const { results } = await db
        .prepare(
          `SELECT ${ITEM_COLUMNS} FROM item
           WHERE deleted_at IS NULL AND status = 'DOING'
             AND pace IS NOT 'CASUAL'
           ORDER BY (
             SELECT max(started_on) FROM item_experience
             WHERE item_id = item.id
           ) DESC, created_at DESC, id DESC
           LIMIT ?`,
        )
        .bind(limit)
        .all<ItemRow>();

      return results.map(toItem);
    },

    async countByTypes(
      types: readonly ContentType[],
      filter: ItemFilter,
    ): Promise<number> {
      const { sql, values } = matching(types, filter);
      const row = await db
        .prepare(`SELECT count(*) AS total FROM item WHERE ${sql}`)
        .bind(...values)
        .first<{ total: number }>();

      return row?.total ?? 0;
    },

    /** The values that live entries of these types can be filtered by. */
    async listFilterValues(
      types: readonly ContentType[],
    ): Promise<ItemFilterValues> {
      const { sql, values } = matching(types);
      const [traits, tags] = await db.batch<{
        type: ContentType;
        status: string;
        year: number | null;
        value: string;
      }>([
        db
          .prepare(`SELECT DISTINCT type, status, year FROM item WHERE ${sql}`)
          .bind(...values),
        db
          .prepare(
            `SELECT DISTINCT value FROM item_facet
             WHERE facet = 'TAG'
               AND item_id IN (SELECT id FROM item WHERE ${sql})
             ORDER BY value`,
          )
          .bind(...values),
      ]);
      const years = new Set(traits.results.map(({ year }) => year));
      const lacksYear = years.delete(null);

      return {
        types: types.filter((type) =>
          traits.results.some((row) => row.type === type),
        ),
        statuses: ITEM_STATUSES.filter((status) =>
          traits.results.some((row) => row.status === status),
        ),
        years: ([...years] as number[]).sort((one, other) => other - one),
        lacksYear,
        tags: tags.results.map(({ value }) => value),
      };
    },

    /**
     * Swaps the cover if the entry is still as `saved`: a slow download must
     * not land on an entry that was changed to another work meanwhile. Leaves
     * `updated_at` alone: the form holds no cover, so no open edit goes stale.
     */
    async setCover(
      saved: Pick<Item, "id" | "coverId" | "updatedAt">,
      coverId: string | null,
    ): Promise<boolean> {
      const result = await db
        .prepare(
          `UPDATE item SET cover_id = ?
           WHERE id = ? AND deleted_at IS NULL
             AND cover_id IS ? AND updated_at = ?`,
        )
        .bind(
          coverId,
          saved.id,
          saved.coverId,
          toEpochMilliseconds(saved.updatedAt),
        )
        .run();

      return result.meta.changes > 0;
    },

    /** Live entries that show this cover. */
    async listByCover(
      coverId: string,
    ): Promise<{ id: string; title: string }[]> {
      const { results } = await db
        .prepare(
          "SELECT id, title FROM item WHERE cover_id = ? AND deleted_at IS NULL",
        )
        .bind(coverId)
        .all<{ id: string; title: string }>();

      return results;
    },

    /**
     * Adds one finished viewing and touches nothing else but the version of
     * the entry. Returns false when the entry is gone, is full, or already has
     * a viewing finished on that date, so a double tap counts once.
     *
     * A finished entry can lack its first viewing: until FR-LIFE-14, one
     * without a date was not stored. `undatedId` records it, or the repeat
     * would count as the first.
     */
    async addFinished(
      id: string,
      experienceId: string,
      undatedId: string,
      finishedOn: string,
      now: Date,
    ): Promise<boolean> {
      const timestamp = toEpochMilliseconds(now);
      const [, added] = await db.batch([
        db
          .prepare(
            `INSERT INTO item_experience (id, item_id, created_at)
             SELECT ?1, id, ?3 FROM item
             WHERE id = ?2 AND deleted_at IS NULL AND status = 'DONE'
               AND NOT EXISTS (
                 SELECT 1 FROM item_experience WHERE item_id = ?2
               )`,
          )
          .bind(undatedId, id, timestamp),
        db
          .prepare(
            `INSERT INTO item_experience
               (id, item_id, finished_on, created_at)
             SELECT ?1, id, ?3, ?4 FROM item
             WHERE id = ?2 AND deleted_at IS NULL AND pace IS NULL
               AND (
                 SELECT count(*) FROM item_experience WHERE item_id = ?2
               ) < ${ITEM_EXPERIENCES_MAX}
               AND NOT EXISTS (
                 SELECT 1 FROM item_experience
                 WHERE item_id = ?2 AND finished_on = ?3
               )`,
          )
          .bind(experienceId, id, finishedOn, timestamp),
        // An open edit form lacks the new viewing and would delete it.
        db
          .prepare(
            `UPDATE item SET updated_at = max(?, updated_at + 1)
             WHERE id = ? AND EXISTS (
               SELECT 1 FROM item_experience WHERE id = ?
             )`,
          )
          .bind(timestamp, id, experienceId),
      ]);

      return added.meta.changes > 0;
    },

    /**
     * Times through a work that ended in a known year, per year and type
     * (FR-LIFE-07). A repeat counts in its own year. A dropped work counts in
     * none, and a long-running game has periods, not times (`timesSeen`).
     */
    async countFinishedByYear(): Promise<
      { year: number; type: ContentType; total: number }[]
    > {
      const { results } = await db
        .prepare(
          `SELECT CAST(substr(finished_on, 1, 4) AS INTEGER) AS year, type,
             count(*) AS total
           FROM item_experience
           JOIN item ON item.id = item_experience.item_id
           WHERE finished_on IS NOT NULL AND deleted_at IS NULL
             AND status <> 'DROPPED' AND pace IS NULL
           GROUP BY 1, type`,
        )
        .all<{ year: number; type: ContentType; total: number }>();

      return results;
    },

    /**
     * Every time through a work that ended in one year, by the rules of
     * `countFinishedByYear`.
     */
    async listFinishedIn(
      year: number,
    ): Promise<{ itemId: string; finishedOn: string }[]> {
      const { results } = await db
        .prepare(
          `SELECT item_id AS itemId, finished_on AS finishedOn
           FROM item_experience
           JOIN item ON item.id = item_experience.item_id
           WHERE finished_on >= ?1 AND finished_on < ?2 AND deleted_at IS NULL
             AND status <> 'DROPPED' AND pace IS NULL
           ORDER BY finished_on, item_experience.created_at`,
        )
        .bind(String(year), String(year + 1))
        .all<{ itemId: string; finishedOn: string }>();

      return results;
    },

    /** Live entries at each score. */
    async countByScore(): Promise<{ score: number; total: number }[]> {
      const { results } = await db
        .prepare(
          `SELECT score, count(*) AS total FROM item
           WHERE deleted_at IS NULL AND score IS NOT NULL
             AND status <> 'DROPPED'
           GROUP BY score`,
        )
        .all<{ score: number; total: number }>();

      return results;
    },

    /** Live entries of each type that has any. */
    async countEachType(): Promise<{ type: ContentType; total: number }[]> {
      const { results } = await db
        .prepare(
          `SELECT type, count(*) AS total FROM item
           WHERE deleted_at IS NULL
           GROUP BY type`,
        )
        .all<{ type: ContentType; total: number }>();

      return results;
    },

    async hasAny(): Promise<boolean> {
      const row = await db
        .prepare("SELECT 1 FROM item WHERE deleted_at IS NULL LIMIT 1")
        .first();

      return row !== null;
    },

    /** Every tag of a live entry, for the picker. */
    async listTags(): Promise<string[]> {
      const { results } = await db
        .prepare(
          `SELECT DISTINCT item_facet.value FROM item_facet
           JOIN item ON item.id = item_facet.item_id
           WHERE item_facet.facet = 'TAG' AND item.deleted_at IS NULL
           ORDER BY item_facet.value`,
        )
        .all<{ value: string }>();

      return results.map((row) => row.value);
    },

    /** Returns false when the entry does not exist or is already deleted. */
    async softDelete(id: string, now: Date): Promise<boolean> {
      const timestamp = toEpochMilliseconds(now);
      const result = await db
        .prepare(
          `UPDATE item SET deleted_at = ?, updated_at = max(?, updated_at + 1)
           WHERE id = ? AND deleted_at IS NULL`,
        )
        .bind(timestamp, timestamp, id)
        .run();

      return result.meta.changes > 0;
    },
  };
}

export type ItemRepository = ReturnType<typeof createItemRepository>;

export async function getItemRepository(): Promise<ItemRepository> {
  return createItemRepository(await getDatabase());
}
