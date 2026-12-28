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
  type ItemStatus,
  type OriginalLanguage,
} from "../schema";
import { DEFAULT_LIST_QUERY, type ItemListQuery } from "../list-query";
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
  score: number | null;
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
  /** What the whole category can be filtered by. */
  filterValues: ItemFilterValues;
}

interface PublicItemServiceDependencies {
  items: Pick<
    ItemRepository,
    | "listByTypes"
    | "countByTypes"
    | "listFilterValues"
    | "listUsedTypes"
    | "findById"
  >;
  /** Display data for live covers; unknown or deleted ids are absent. */
  resolveCovers: (ids: string[]) => Promise<Record<string, ItemCover>>;
}

export function createPublicItemService({
  items,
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
        score: item.score,
        recommendation: item.recommendation,
        timesSeen: timesSeen(item.status, item.experiences),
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

      const [list, filterValues, usedTypes] = await Promise.all([
        items.listByTypes(
          types,
          filter,
          sort,
          PUBLIC_ITEMS_PER_PAGE,
          (page - 1) * PUBLIC_ITEMS_PER_PAGE,
        ),
        items.listFilterValues(types),
        items.listUsedTypes(),
      ]);
      return {
        items: await toPublic(list),
        query,
        total,
        totalPages,
        categories: [...new Set(usedTypes.map(categoryOf))],
        filterValues,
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
  const [{ getItemRepository }, { getMediaService }] = await Promise.all([
    import("./item.repository"),
    import("@/features/media"),
  ]);
  const media = await getMediaService();

  return createPublicItemService({
    items: await getItemRepository(),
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
