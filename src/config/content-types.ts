/**
 * Life list types (architecture.md 3.1). `category` is the public address
 * segment, `/life/<category>` (ADR-0047). Stored in `item.type` without a
 * database check, so a new type is one entry here.
 */
export const contentTypes = {
  FILM: { adminLabel: "Film", category: "movies" },
  SERIES: { adminLabel: "Series", category: "movies" },
  DOCUMENTARY: { adminLabel: "Documentary", category: "movies" },
  ANIME: { adminLabel: "Anime", category: "movies" },
} as const satisfies Record<string, { adminLabel: string; category: string }>;

export type ContentType = keyof typeof contentTypes;

export const CONTENT_TYPES = Object.keys(contentTypes) as ContentType[];

/**
 * Public categories, in Chinese (ADR-0047). `status` names every state but
 * done, which needs no mark. `seen` counts repeats. Both verbs differ by
 * category.
 */
export const lifeCategories = {
  movies: {
    label: "影视",
    seen: "看过",
    status: { WISHLIST: "想看", DOING: "在看", DROPPED: "弃了" },
  },
} as const satisfies Record<
  (typeof contentTypes)[ContentType]["category"],
  { label: string; seen: string; status: Record<string, string> }
>;

export type LifeCategory = keyof typeof lifeCategories;

export function typesInCategory(category: LifeCategory): ContentType[] {
  return CONTENT_TYPES.filter(
    (type) => contentTypes[type].category === category,
  );
}
