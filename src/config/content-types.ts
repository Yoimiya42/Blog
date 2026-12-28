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
