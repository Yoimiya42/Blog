import { connection } from "next/server";

import {
  categoryOf,
  CONTENT_TYPES,
  LIFE_CATEGORIES,
  typesInCategory,
  type ContentType,
  type LifeCategory,
  lifeCategories,
} from "@/config/content-types";
import { WORK_SOURCES } from "@/lib/metadata";

import {
  ITEM_SCORES,
  PUBLIC_ITEMS_PER_PAGE,
  timesSeen,
  type Item,
  type ItemExperience,
  type ItemPace,
  type ItemFacts,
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
  category: LifeCategory;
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
  facts: ItemFacts;
  tags: string[];
  recommendation: string;
  timesSeen: number;
  /** Viewings with something to tell, newest first. */
  viewings: Omit<ItemExperience, "id">[];
  cover: ItemCover | null;
  /** Where the facts come from. The source's terms require name and link. */
  source: { name: string; url: string } | null;
}

/** `/life` (FR-LIFE-18). */
export interface PublicHome {
  /** In progress, the last one begun first. */
  current: PublicItem[];
  /** Finished on a known date, latest first. */
  finished: PublicItem[];
  /** Every category that has entries. */
  sizes: CategorySize[];
  numbers: LifeNumbers;
}

/** FR-LIFE-07. Dropped works are in none of them. */
export interface LifeNumbers {
  /** Finished times per year, newest year first, and per category. */
  years: { year: number; total: number; sizes: CategorySize[] }[];
  /** Null without a single score. One decimal place. */
  average: number | null;
  /** Works at each score from 10 to 1; empty without a score. */
  scores: { score: number; total: number }[];
}

/** One time through a work, as the year page shows it. */
export interface FinishedItem {
  item: PublicItem;
  /** `2026`, `2026-05`, or `2026-05-03`. */
  finishedOn: string;
}

export interface PublicYear {
  year: number;
  /** Oldest first. */
  entries: FinishedItem[];
  sizes: CategorySize[];
  /** The nearest years with anything in them. */
  previous: number | null;
  next: number | null;
}

type YearCount = { year: number; type: ContentType; total: number };

function toNumbers(
  counts: readonly YearCount[],
  scored: readonly { score: number; total: number }[],
): LifeNumbers {
  const years = [...new Set(counts.map(({ year }) => year))]
    .sort((one, other) => other - one)
    .map((year) => {
      const sizes = toSizes(counts.filter((count) => count.year === year));
      return {
        year,
        total: sizes.reduce((sum, { size }) => sum + size, 0),
        sizes,
      };
    });
  const works = scored.reduce((sum, { total }) => sum + total, 0);
  const points = scored.reduce(
    (sum, { score, total }) => sum + score * total,
    0,
  );

  return {
    years,
    average: works === 0 ? null : Math.round((points / works) * 10) / 10,
    scores:
      works === 0
        ? []
        : ITEM_SCORES.toReversed().map((score) => ({
            score,
            total: scored.find((row) => row.score === score)?.total ?? 0,
          })),
  };
}

export interface CategorySize {
  category: LifeCategory;
  size: number;
}

/** Adds up the types of each category, in the order visitors see them. */
function toSizes(
  types: readonly { type: ContentType; total: number }[],
): CategorySize[] {
  return LIFE_CATEGORIES.map((category) => ({
    category,
    size: types
      .filter(({ type }) => categoryOf(type) === category)
      .reduce((sum, { total }) => sum + total, 0),
  })).filter(({ size }) => size > 0);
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

/** A handful each: the home is a way in, not a list. */
const HOME_ITEMS_MAX = 10;

/** When the entry was last begun; blank when nobody knows. */
const startOf = ({ experiences }: Item) => experiences[0]?.startedOn ?? "";

interface PublicItemServiceDependencies {
  items: Pick<
    ItemRepository,
    | "listByTypes"
    | "countByTypes"
    | "listFilterValues"
    | "countEachType"
    | "countFinishedByYear"
    | "countByScore"
    | "listFinishedIn"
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
        category: categoryOf(item.type),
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
        facts: item.facts,
        tags: item.tags,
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
      if (filter.type && !types.includes(filter.type)) return null;
      const total = await items.countByTypes(types, filter);
      const totalPages = Math.max(1, Math.ceil(total / PUBLIC_ITEMS_PER_PAGE));
      if (page > totalPages) return null;

      const [list, filterValues, typeCounts, sets] = await Promise.all([
        items.listByTypes(
          types,
          filter,
          // The board of games is cut into pages in its own order.
          lifeCategories[category].layout === "love" ? "love" : sort,
          PUBLIC_ITEMS_PER_PAGE,
          (page - 1) * PUBLIC_ITEMS_PER_PAGE,
        ),
        items.listFilterValues(types),
        items.countEachType(),
        collections.listPublic(category),
      ]);
      return {
        items: await toPublic(list),
        query,
        total,
        totalPages,
        categories: toSizes(typeCounts).map(({ category }) => category),
        collections: sets,
        filterValues,
      };
    },

    /** What visitors see first: now, lately, and the way to the rest. */
    async getHome(): Promise<PublicHome> {
      const anything = { type: null, year: null, tag: null };
      const [current, finished, types, byYear, byScore] = await Promise.all([
        items.listByTypes(
          CONTENT_TYPES,
          { ...anything, status: "DOING" },
          "finished",
          HOME_ITEMS_MAX,
          0,
        ),
        items.listByTypes(
          CONTENT_TYPES,
          { ...anything, status: "DONE" },
          "finished",
          HOME_ITEMS_MAX,
          0,
        ),
        items.countEachType(),
        items.countFinishedByYear(),
        items.countByScore(),
      ]);

      const [shownNow, shownLately] = [
        current.toSorted((one, other) =>
          startOf(other).localeCompare(startOf(one)),
        ),
        // The order puts entries without a date last; they are not news.
        finished.filter(({ experiences }) =>
          experiences.some(({ finishedOn }) => finishedOn !== null),
        ),
      ];
      const shown = await toPublic([...shownNow, ...shownLately]);

      return {
        current: shown.slice(0, shownNow.length),
        finished: shown.slice(shownNow.length),
        sizes: toSizes(types),
        numbers: toNumbers(byYear, byScore),
      };
    },

    /** Null for a year without a finished work. */
    async getYear(year: number): Promise<PublicYear | null> {
      const [finished, counts] = await Promise.all([
        items.listFinishedIn(year),
        items.countFinishedByYear(),
      ]);
      if (finished.length === 0) return null;

      const ids = [...new Set(finished.map(({ itemId }) => itemId))];
      const shown = await toPublic(await items.listByIds(ids));
      const byId = new Map(shown.map((item) => [item.id, item]));
      const { years } = toNumbers(counts, []);
      const at = years.findIndex((one) => one.year === year);

      return {
        year,
        entries: finished.flatMap(({ itemId, finishedOn }) => {
          const item = byId.get(itemId);
          return item ? [{ item, finishedOn }] : [];
        }),
        sizes: years[at]?.sizes ?? [],
        // Years come newest first.
        previous: years[at + 1]?.year ?? null,
        next: years[at - 1]?.year ?? null,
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
