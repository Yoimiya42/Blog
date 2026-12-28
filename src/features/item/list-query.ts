import {
  CONTENT_TYPES,
  type ContentType,
  type LifeCategory,
} from "@/config/content-types";
import { parsePageNumber } from "@/lib/page-number";

import { ITEM_STATUSES, type ItemStatus } from "./schema";

/** Finish date is the default, so its name never stands in an address. */
export const ITEM_SORTS = ["finished", "score", "year"] as const;

export type ItemSort = (typeof ITEM_SORTS)[number];

/** Games have one order, which is no choice in the address (Issue #233). */
export type ItemOrder = ItemSort | "love";

export interface ItemFilter {
  /** One type of the category, such as documentaries. */
  type: ContentType | null;
  status: ItemStatus | null;
  /** Year of release, not of viewing. */
  year: number | null;
  tag: string | null;
}

/** What a category address asks for (FR-LIFE-06). */
export interface ItemListQuery extends ItemFilter {
  sort: ItemSort;
  page: number;
}

export const DEFAULT_LIST_QUERY: ItemListQuery = {
  type: null,
  status: null,
  year: null,
  tag: null,
  sort: "finished",
  page: 1,
};

/** The parts of the address, blank for a default. */
export type ItemListParams = Record<keyof ItemListQuery, string>;

const TAG_MAX_LENGTH = 100;

/**
 * Null for a value that no control produces, which the page answers with 404.
 * A blank one counts as absent: a form without scripts sends every field. An
 * unknown tag is valid, because a shared address can outlive its tag.
 */
export function parseListQuery(
  params: Record<string, string | string[] | undefined>,
): ItemListQuery | null {
  const read = (name: keyof ItemListQuery) => params[name] || undefined;
  const type = read("type");
  const status = read("status");
  const year = read("year");
  const tag = read("tag");
  const sort = read("sort") ?? DEFAULT_LIST_QUERY.sort;
  const page = parsePageNumber(read("page"));

  const knownType = CONTENT_TYPES.find((known) => known.toLowerCase() === type);
  const knownStatus = ITEM_STATUSES.find(
    (known) => known.toLowerCase() === status,
  );
  const knownSort = ITEM_SORTS.find((known) => known === sort);
  if (type !== undefined && !knownType) return null;
  if (status !== undefined && !knownStatus) return null;
  if (year !== undefined && !/^[12]\d{3}$/.test(String(year))) return null;
  if (Array.isArray(tag) || (tag && tag.length > TAG_MAX_LENGTH)) return null;
  if (!knownSort || Number.isNaN(page)) return null;

  return {
    type: knownType ?? null,
    status: knownStatus ?? null,
    year: year === undefined ? null : Number(year),
    tag: tag ?? null,
    sort: knownSort,
    page,
  };
}

export function toListParams(query: ItemListQuery): ItemListParams {
  return {
    type: query.type?.toLowerCase() ?? "",
    status: query.status?.toLowerCase() ?? "",
    year: query.year === null ? "" : String(query.year),
    tag: query.tag ?? "",
    sort: query.sort === DEFAULT_LIST_QUERY.sort ? "" : query.sort,
    page: query.page === 1 ? "" : String(query.page),
  };
}

/** The address of a list. Defaults are left out, so each list has one. */
export function listPath(
  category: LifeCategory,
  params: Partial<ItemListParams> = {},
): string {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== ""),
  ).toString();

  return `/life/${category}${search === "" ? "" : `?${search}`}`;
}

export function isFiltered({ type, status, year, tag }: ItemFilter): boolean {
  return [type, status, year, tag].some((value) => value !== null);
}
