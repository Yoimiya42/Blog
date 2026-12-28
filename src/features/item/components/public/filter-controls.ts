import {
  contentTypes,
  lifeCategories,
  type LifeCategory,
} from "@/config/content-types";

import { toListParams } from "../../list-query";
import type { ItemStatus } from "../../schema";
import type { PublicItemPage } from "../../server/public-item.service";
import type { FilterControl } from "./item-filter-bar";

/**
 * Only the controls that change something: a value that every entry shares
 * filters nothing. One tag stays on offer, because entries may have none. The value in the address stays on offer, even when no entry
 * has it any more, or the control would show another one.
 */
export function filterControls(
  category: LifeCategory,
  { query, filterValues, total }: PublicItemPage,
): FilterControl[] {
  const { seen, latest, layout, status: names } = lifeCategories[category];
  const params = toListParams(query);

  function toControl<T extends string | number>(
    name: "type" | "status" | "year" | "tag",
    label: string,
    values: readonly T[],
    canNarrow: boolean,
    current: T | null,
    toOption: (value: T) => FilterControl["options"][number],
  ): FilterControl[] {
    const offered =
      current === null || values.includes(current)
        ? values
        : [current, ...values];
    if (current === null && !canNarrow) return [];

    return [
      {
        name,
        label,
        options: [
          { value: "", label: `全部${label}` },
          ...offered.map(toOption),
        ],
      },
    ];
  }

  const filters = [
    ...toControl(
      "type",
      "类型",
      filterValues.types,
      filterValues.types.length > 1,
      query.type,
      (type) => ({
        value: type.toLowerCase(),
        label: contentTypes[type].label,
      }),
    ),
    ...toControl(
      "status",
      "状态",
      filterValues.statuses,
      filterValues.statuses.length > 1,
      query.status,
      (status: ItemStatus) => ({
        value: status.toLowerCase(),
        label: status === "DONE" ? seen : names[status],
      }),
    ),
    ...toControl(
      "year",
      "年份",
      filterValues.years,
      filterValues.years.length + Number(filterValues.lacksYear) > 1,
      query.year,
      (year) => ({
        value: String(year),
        label: `${year} 年`,
      }),
    ),
    ...toControl(
      "tag",
      "标签",
      filterValues.tags,
      filterValues.tags.length > 0,
      query.tag,
      (tag) => ({
        value: tag,
        label: tag,
      }),
    ),
  ];
  const sort: FilterControl = {
    name: "sort",
    label: "排序",
    options: [
      { value: "", label: latest },
      { value: "score", label: "评分最高" },
      { value: "year", label: "年份最新" },
    ],
  };
  // The love of a game orders its page, and nothing else does.
  const canSort =
    layout !== "love" &&
    (filters.length > 0 || total > 1 || params.sort !== "");

  return canSort ? [...filters, sort] : filters;
}
