import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PublicItem } from "@/features/item";
import {
  drawAxis,
  thickness,
  toMonth,
} from "@/features/item/components/public/reading/axis";
import { BookShelf } from "@/features/item/components/public/reading/book-shelf";
import { ReadingAxis } from "@/features/item/components/public/reading/reading-axis";
import { BLANK_FACTS } from "@/features/item/schema";

const NOW = toMonth("2026-12");
const book = (
  id: string,
  startedOn: string | null,
  finishedOn: string | null,
  patch: Partial<PublicItem> = {},
): PublicItem => ({
  id: id.padEnd(12, "0"),
  type: "BOOK",
  category: "books",
  title: id,
  original: null,
  creator: "加西亚·马尔克斯",
  year: null,
  status: "DONE",
  pace: null,
  score: null,
  hours: null,
  facts: BLANK_FACTS,
  tags: [],
  recommendation: "",
  timesSeen: 1,
  viewings:
    startedOn || finishedOn ? [{ startedOn, finishedOn, city: null }] : [],
  cover: null,
  source: null,
  ...patch,
});

describe("reading axis (#232)", () => {
  const draw = (...books: PublicItem[]) => {
    const axis = drawAxis(books, NOW);
    return {
      ...axis,
      bars: axis.entries.map(({ item, row, end, lane }) => [
        item.title,
        row,
        end,
        lane,
      ]),
    };
  };

  it("runs from now down, one row for each finished book", () => {
    const { bars, months, years } = draw(
      book("a", "2026-10", "2026-12"),
      book("b", "2026-12", "2026-12-03"),
      book("c", null, "2025-11"),
    );
    // Both of December share the month, and November 2025 is far below.
    expect(bars).toEqual([
      ["b", 1, 2, 0],
      ["a", 2, 5, 0],
      ["c", 15, 16, 0],
    ]);
    expect(months).toHaveLength(14);
    expect(years.map(({ year }) => year)).toEqual([2026, 2025]);
  });

  it("needs one lane for a month full of books", () => {
    const month = Array.from({ length: 20 }, (_, index) =>
      book(`b${index}`, "2026-12", "2026-12"),
    );
    expect(drawAxis(month, NOW).lanes).toBe(1);
  });

  it("puts a free lane to use again", () => {
    const { lanes, bars } = draw(
      book("a", "2026-11", "2026-12"),
      book("b", "2026-01", "2026-03"),
    );
    expect(lanes).toBe(1);
    expect(bars.map(([, , , lane]) => lane)).toEqual([0, 0]);
  });

  it("keeps an open book at now, and sets aside one without dates", () => {
    const { entries, undated } = draw(
      book("open", "2026-06", null, { status: "DOING" }),
      book("lost", null, null),
    );
    expect(entries).toMatchObject([{ isOpen: true, row: 1, end: 8 }]);
    expect(undated.map(({ title }) => title)).toEqual(["lost"]);
    expect(drawAxis([], NOW).entries).toEqual([]);
  });

  it("draws pages as thickness within limits", () => {
    expect([thickness("40"), thickness("520"), thickness("9000")]).toEqual([
      5, 20, 40,
    ]);
    expect(thickness("")).toBe(thickness("200"));
  });

  it("names every book, whatever the order", () => {
    const books = [
      book("done", "2026-01", "2026-02", {
        facts: { ...BLANK_FACTS, pages: "320", country: "哥伦比亚" },
      }),
      book("wish", null, null, { status: "WISHLIST" }),
      book("lost", null, null),
    ];
    for (const hasAxis of [true, false]) {
      const html = renderToStaticMarkup(ReadingAxis({ items: books, hasAxis }));
      for (const text of ["done", "wish", "lost", "320 页", "还没读"]) {
        expect(html).toContain(text);
      }
      expect(html).toContain("加西亚·马尔克斯，哥伦比亚");
      expect(html.includes("axis__bar")).toBe(hasAxis);
    }
  });

  it("puts a collection on a shelf with the family names", () => {
    const html = renderToStaticMarkup(
      BookShelf({
        ranked: true,
        works: [
          { item: book("百年孤独", null, null), note: "雨下了四年。" },
          { item: book("雪国", null, null, { creator: "川端康成" }), note: "" },
        ],
      }),
    );
    expect(html).toContain('spine__author">马尔克斯<');
    expect(html).toContain('spine__author">川端康成<');
    expect(html).toContain("雨下了四年。");
    expect(html).toContain("<span>2</span>");
  });
});
