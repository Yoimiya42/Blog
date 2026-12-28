import { connection } from "next/server";

import {
  categoryOf,
  typesInCategory,
  type LifeCategory,
} from "@/config/content-types";
import { WORK_SOURCES } from "@/lib/metadata";

import {
  PUBLIC_ITEMS_PER_PAGE,
  timesSeen,
  type Item,
  type ItemExperience,
  type ItemPace,
  type ItemProgramme,
  type ItemStatus,
  type OriginalLanguage,
} from "../schema";
import { DEFAULT_LIST_QUERY, type ItemListQuery } from "../list-query";
import type { CollectionRepository } from "./collection.repository";
import type { ItemFilterValues, ItemRepository } from "./item.repository";

export interface ItemCover {
  url: string;
  srcSet: string;
  width: number;
  height: number;
}

/** What a visitor may read. Every live entry is public (FR-ADMIN-12). */
export interface PublicItem {
  id: string;
  title: string;
  /** Null when it only repeats the title. */
  original: { title: string; language: OriginalLanguage | null } | null;
  creator: string | null;
  year: number | null;
  status: ItemStatus;
  /** Set for a long-running game. */
  pace: ItemPace | null;
  score: number | null;
  hours: number | null;
  /** Set for a classical track (FR-LIFE-16). */
  programme: ItemProgramme | null;
  recommendation: string;
  timesSeen: number;
  /** Viewings with something to tell, newest first. */
  viewings: Omit<ItemExperience, "id">[];
  cover: ItemCover | null;
  /** Where the facts come from. The source's terms require name and link. */
  source: { name: string; url: string } | null;
}

export interface PublicItemPage {
  items: PublicItem[];
  /** What was asked for, the page number included. */
  query: ItemListQuery;
  /** Entries that pass the filter, on all pages. */
  total: number;
  totalPages: number;
  /** Every category that has an entry, for the way between them. */
  categories: LifeCategory[];
  /** Collections of the category. */
  collections: { id: string; title: string }[];
  /** What the whole category can be filtered by. */
  filterValues: ItemFilterValues;
}

/** One collection with all its works (FR-LIFE-13). */
export interface PublicCollection {
  id: string;
  category: LifeCategory;
  title: string;
  description: string;
  ranked: boolean;
  works: { item: PublicItem; note: string }[];
}

interface PublicItemServiceDependencies {
  items: Pick<
    ItemRepository,
    | "listByTypes"
    | "countByTypes"
    | "listFilterValues"
    | "listUsedTypes"
    | "listByIds"
    | "findById"
  >;
  collections: Pick<CollectionRepository, "findById" | "listPublic">;
  /** Display data for live covers; unknown or deleted ids are absent. */
  resolveCovers: (ids: string[]) => Promise<Record<string, ItemCover>>;
}

export function createPublicItemService({
  items,
  collections,
  resolveCovers,
}: PublicItemServiceDependencies) {
  async function toPublic(list: Item[]): Promise<PublicItem[]> {
    const ids = list.flatMap((item) => item.coverId ?? []);
    const covers = ids.length > 0 ? await resolveCovers(ids) : {};

    return list.map((item) => {
      const cover = item.coverId === null ? undefined : covers[item.coverId];

      return {
        id: item.id,
        title: item.title,
        original:
          item.originalTitle === null || item.originalTitle === item.title
            ? null
            : { title: item.originalTitle, language: item.originalLanguage },
        creator: item.creator,
        year: item.year,
        status: item.status,
        pace: item.pace,
        score: item.score,
        hours: item.hours,
        programme: item.programme,
        recommendation: item.recommendation,
        timesSeen: timesSeen(item),
        viewings: item.experiences
          .filter(
            ({ startedOn, finishedOn, city }) =>
              startedOn !== null || finishedOn !== null || city !== null,
          )
          .map(({ startedOn, finishedOn, city }) => ({
            startedOn,
            finishedOn,
            city,
          })),
        cover: cover
          ? {
              url: cover.url,
              srcSet: cover.srcSet,
              width: cover.width,
              height: cover.height,
            }
          : null,
        source: item.work && {
          name: WORK_SOURCES[item.work.source].name,
          url: item.work.url,
        },
      };
    });
  }

  return {
    /** Null for a page number outside the category. Page 1 always exists. */
    async listPage(
      category: LifeCategory,
      query: ItemListQuery = DEFAULT_LIST_QUERY,
    ): Promise<PublicItemPage | null> {
      const { page, sort, ...filter } = query;
      if (!Number.isInteger(page) || page < 1) return null;

      const types = typesInCategory(category);
      const total = await items.countByTypes(types, filter);
      const totalPages = Math.max(1, Math.ceil(total / PUBLIC_ITEMS_PER_PAGE));
      if (page > totalPages) return null;

      const [list, filterValues, usedTypes, sets] = await Promise.all([
        items.listByTypes(
          types,
          filter,
          sort,
          PUBLIC_ITEMS_PER_PAGE,
          (page - 1) * PUBLIC_ITEMS_PER_PAGE,
        ),
        items.listFilterValues(types),
        items.listUsedTypes(),
        collections.listPublic(category),
      ]);
      return {
        items: await toPublic(list),
        query,
        total,
        totalPages,
        categories: [...new Set(usedTypes.map(categoryOf))],
        collections: sets,
        filterValues,
      };
    },

    /** Null for a deleted collection and for one without a work to show. */
    async getCollection(id: string): Promise<PublicCollection | null> {
      const collection = await collections.findById(id);
      if (!collection || collection.entries.length === 0) return null;

      const found = await toPublic(
        await items.listByIds(collection.entries.map(({ itemId }) => itemId)),
      );
      const byId = new Map(found.map((item) => [item.id, item]));
      const { category, title, description, ranked } = collection;

      return {
        id: collection.id,
        category,
        title,
        description,
        ranked,
        works: collection.entries.flatMap(({ itemId, note }) => {
          const item = byId.get(itemId);
          return item ? [{ item, note }] : [];
        }),
      };
    },

    /** Null for a deleted entry and for one of another category. */
    async get(category: LifeCategory, id: string): Promise<PublicItem | null> {
      const item = await items.findById(id);
      if (!item || categoryOf(item.type) !== category) return null;

      const [shown] = await toPublic([item]);
      return shown;
    },
  };
}

export type PublicItemService = ReturnType<typeof createPublicItemService>;

export async function getPublicItemService(): Promise<PublicItemService> {
  // Loaded lazily, as in `getItemService`.
  const [
    { getItemRepository },
    { getCollectionRepository },
    { getMediaService },
  ] = await Promise.all([
    import("./item.repository"),
    import("./collection.repository"),
    import("@/features/media"),
  ]);
  const media = await getMediaService();

  return createPublicItemService({
    items: await getItemRepository(),
    collections: await getCollectionRepository(),
    resolveCovers: (ids) => media.resolveCovers(ids),
  });
}

/**
 * Whether the life list has anything to show, for the navigation of every
 * personal page. A failure hides one link; it must not take the page down.
 */
export async function hasPublicItems(): Promise<boolean> {
  // Before the try: it stops a static build here, by throwing.
  await connection();
  try {
    const { getItemRepository } = await import("./item.repository");
    return await (await getItemRepository()).hasAny();
  } catch (error) {
    console.error(
      JSON.stringify({ event: "item.nav_failed", error: String(error) }),
    );
    return false;
  }
}
