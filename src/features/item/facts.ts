import type { ContentType } from "@/config/content-types";

import type { FactField } from "./schema";

const SCREEN: FactField[] = ["country", "cast"];

/** Which facts an entry has. The form asks for no others, and none is kept. */
export const FACTS_BY_TYPE: Record<ContentType, readonly FactField[]> = {
  FILM: SCREEN,
  SERIES: SCREEN,
  DOCUMENTARY: SCREEN,
  ANIME: SCREEN,
  BOOK: ["country", "pages"],
  GAME: [],
  SONG: ["length"],
  CLASSICAL: [
    "nickname",
    "catalogue",
    "country",
    "movement",
    "performers",
    "length",
  ],
};

/** Shapes the displays compute with. Every other fact is free text. */
export const FACT_SHAPES: Partial<
  Record<FactField, { pattern: RegExp; message: string }>
> = {
  pages: { pattern: /^[1-9]\d{0,4}$/, message: "Enter a number of pages" },
  length: {
    pattern: /^\d{1,3}:[0-5]\d$/,
    message: "Enter minutes and seconds, such as 5:12",
  },
};
