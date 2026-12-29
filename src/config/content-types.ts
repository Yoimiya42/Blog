/**
 * Life list types (architecture.md 3.1). `category` is the public address
 * segment, `/life/<category>` (ADR-0047). Stored in `item.type` without a
 * database check, so a new type is one entry here.
 */
export const contentTypes = {
  FILM: { adminLabel: "Film", label: "电影", category: "movies" },
  SERIES: { adminLabel: "Series", label: "剧集", category: "movies" },
  DOCUMENTARY: {
    adminLabel: "Documentary",
    label: "纪录片",
    category: "movies",
  },
  ANIME: { adminLabel: "Anime", label: "番剧", category: "movies" },
  BOOK: { adminLabel: "Book", label: "书", category: "books" },
  GAME: { adminLabel: "Game", label: "游戏", category: "games" },
  SONG: { adminLabel: "Song", label: "单曲", category: "music" },
  CLASSICAL: { adminLabel: "Classical", label: "古典", category: "music" },
} as const satisfies Record<
  string,
  { adminLabel: string; label: string; category: string }
>;

export type ContentType = keyof typeof contentTypes;

export const CONTENT_TYPES = Object.keys(contentTypes) as ContentType[];

interface CategoryText {
  label: string;
  /** Counts repeats and names the finished state. */
  seen: string;
  /** Every other state. Finished needs no mark. */
  status: { WISHLIST: string; DOING: string; DROPPED: string };
  /** Order by finish date. */
  latest: string;
  /** Measure word of one work. */
  unit: string;
  /** A collection of works. */
  collection: string;
  /** One time through a work, and doing it again, in the English admin. */
  admin: { time: string; again: string };
  /** Works before this year are mistakes. */
  firstYear: number;
  /** Heading of its page; the label names it everywhere else. */
  heading: string;
  /** Its display (PRD 2.3). */
  layout: "tickets" | "axis" | "love" | "strings";
  /** The display of one collection. */
  collectionLayout: "poster" | "shelf" | "record";
}

/** Public categories, in the order visitors see them, in Chinese (ADR-0047). */
export const lifeCategories = {
  movies: {
    label: "影视",
    seen: "看过",
    status: { WISHLIST: "想看", DOING: "在看", DROPPED: "弃了" },
    latest: "最近看完",
    unit: "部",
    collection: "片单",
    admin: { time: "viewing", again: "Seen again today" },
    firstYear: 1870,
    heading: "票根",
    layout: "tickets",
    collectionLayout: "poster",
  },
  books: {
    label: "书籍",
    seen: "读过",
    status: { WISHLIST: "想读", DOING: "在读", DROPPED: "弃了" },
    latest: "最近读完",
    unit: "本",
    collection: "书单",
    admin: { time: "reading", again: "Read again today" },
    firstYear: 1000,
    heading: "读书的时间",
    layout: "axis",
    collectionLayout: "shelf",
  },
  games: {
    label: "游戏",
    seen: "玩过",
    status: { WISHLIST: "待玩", DOING: "在玩", DROPPED: "放下了" },
    latest: "最近玩完",
    unit: "款",
    collection: "游戏单",
    admin: { time: "playthrough", again: "Played again today" },
    firstYear: 1950,
    heading: "越喜欢，越大",
    layout: "love",
    collectionLayout: "poster",
  },
  music: {
    label: "音乐",
    seen: "听过",
    status: { WISHLIST: "想听", DOING: "在听", DROPPED: "不听了" },
    // A song is not finished on a day; without one, the newest entry leads.
    latest: "最近加入",
    unit: "首",
    collection: "歌单",
    admin: { time: "listening", again: "Heard again today" },
    firstYear: 1000,
    heading: "音乐",
    layout: "strings",
    collectionLayout: "record",
  },
} as const satisfies Record<
  (typeof contentTypes)[ContentType]["category"],
  CategoryText
>;

/**
 * States of a game without an end (FR-LIFE-15). `MAIN` and `CASUAL` stand in
 * for "in progress", and leaving one is not finishing it.
 */
export const longRunning = {
  playing: { MAIN: "主力", CASUAL: "偶尔玩" },
  left: "退游",
} as const;

export type LifeCategory = keyof typeof lifeCategories;

export const LIFE_CATEGORIES = Object.keys(lifeCategories) as LifeCategory[];

export function typesInCategory(category: LifeCategory): ContentType[] {
  return CONTENT_TYPES.filter(
    (type) => contentTypes[type].category === category,
  );
}

export function categoryOf(type: ContentType): LifeCategory {
  return contentTypes[type].category;
}
