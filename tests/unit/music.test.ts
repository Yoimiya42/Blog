import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CollectionPage, ItemGrid, type PublicItem } from "@/features/item";
import { toHarp } from "@/features/item/components/public/music/harp";
import {
  ARM,
  armAngle,
  PIVOT,
  toBands,
  toSeconds,
  toSides,
} from "@/features/item/components/public/music/pressing";
import { Strings } from "@/features/item/components/public/music/strings";
import { DEFAULT_LIST_QUERY } from "@/features/item/list-query";
import { BLANK_FACTS, type ItemFacts } from "@/features/item/schema";
import { lifeOf } from "@/lib/metadata/classical/lives";
import { composers } from "@/lib/metadata/classical/vocabulary";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {} }),
  usePathname: () => "/life/music",
  useSearchParams: () => new URLSearchParams(),
}));

const song = (
  id: string,
  patch: Partial<PublicItem> = {},
  facts: Partial<ItemFacts> = {},
): PublicItem => ({
  id: id.padEnd(12, "0"),
  type: "SONG",
  category: "music",
  title: id,
  original: null,
  creator: null,
  year: null,
  status: "DONE",
  pace: null,
  score: null,
  hours: null,
  facts: { ...BLANK_FACTS, ...facts },
  tags: [],
  recommendation: "",
  timesSeen: 1,
  viewings: [],
  cover: null,
  source: null,
  ...patch,
});

describe("record (#234)", () => {
  it("presses even sides of seven songs at most", () => {
    const sizes = (count: number) =>
      toSides(Array.from({ length: count }, (_, index) => index)).map(
        ({ length }) => length,
      );
    expect(sizes(1)).toEqual([1]);
    expect(sizes(7)).toEqual([7]);
    expect(sizes(9)).toEqual([5, 4]);
    expect(sizes(17)).toEqual([6, 6, 5]);
    for (let count = 1; count <= 100; count += 1) {
      expect(sizes(count).reduce((sum, size) => sum + size)).toBe(count);
      expect(Math.max(...sizes(count))).toBeLessThanOrEqual(7);
    }
  });

  it("makes a band as wide as its song is long", () => {
    const [short, long, unknown] = toBands([180, 360, null]);
    const width = (band: { outer: number; inner: number }) =>
      band.outer - band.inner;
    expect(width(long) / width(short)).toBeCloseTo(2);
    expect(width(unknown)).toBeGreaterThan(width(short));
    // From the rim to the label, without an overlap.
    expect(short.outer).toBe(490);
    expect(long.outer).toBeLessThan(short.inner);
    expect(unknown.inner).toBeCloseTo(205);
    expect(toSeconds("4:36")).toBe(276);
    expect(toSeconds("")).toBeNull();
  });

  it("puts the needle on the band", () => {
    for (const radius of [205, 300, 490]) {
      // 0 hangs straight down; the arm turns clockwise from there.
      const angle = ((armAngle(radius) + 90) * Math.PI) / 180;
      const tip = {
        x: PIVOT.x + ARM * Math.cos(angle),
        y: PIVOT.y + ARM * Math.sin(angle),
      };
      expect(Math.hypot(tip.x - 500, tip.y - 500)).toBeCloseTo(radius);
    }
  });

  it("lists every song of every side, with its link to listen", () => {
    const source = { name: "Apple Music", url: "https://music.apple.com/a" };
    const songs = Array.from({ length: 9 }, (_, index) =>
      song(`song${index}`, index === 0 ? { source } : {}, { length: "4:36" }),
    );
    const html = renderToStaticMarkup(
      CollectionPage({
        collection: {
          id: "abc123def456",
          category: "music",
          title: "老唱片店",
          description: "",
          ranked: false,
          works: songs.map((item, index) => ({
            item,
            note: index === 8 ? "最后一首。" : "",
          })),
          siblings: [],
        },
      }),
    );
    expect(html.match(/<li class="song"/g)).toHaveLength(9);
    expect(html).toContain("A 面");
    expect(html).toContain("B 面");
    expect(html).toContain("2 面，9 首");
    expect(html).toContain("最后一首。");
    expect(html).toContain('aria-label="在 Apple Music 上听《song0》"');
    expect(html).not.toMatch(/<audio|previewUrl/);
  });
});

describe("strings (#234)", () => {
  const work = (
    id: string,
    creator: string,
    year: number | null,
    movement = "",
  ) =>
    song(
      id,
      { type: "CLASSICAL", creator, year },
      { movement, country: "德国" },
    );

  it("knows the life of every composer in the vocabulary", () => {
    for (const { name } of composers) {
      const life = lifeOf(name)!;
      expect(life, name).not.toBeNull();
      expect((life.died ?? 2026) - life.born, name).toBeGreaterThan(30);
    }
    expect(lifeOf("toString")).toBeNull();
  });

  it("draws a string per composer, the oldest at the top", () => {
    const { strands, eras } = toHarp(
      [
        work("b", "贝多芬", 1801),
        work("a", "巴赫", 1720),
        work("b2", "贝多芬", null),
        work("c", "某人", 1950),
      ],
      2026,
    );
    expect(strands.map(({ composer }) => composer)).toEqual([
      "巴赫",
      "贝多芬",
      "某人",
    ]);
    expect(strands[0].about).toBe("德国，1685–1750");
    expect(strands[2].about).toBe("德国");
    for (const { from, to, notes } of strands) {
      for (const { at } of notes) {
        expect(at).toBeGreaterThanOrEqual(from);
        expect(at).toBeLessThanOrEqual(to);
      }
    }
    expect(strands[1].notes.map(({ isDated }) => isDated).toSorted()).toEqual([
      false,
      true,
    ]);
    expect(eras.map(({ name }) => name)).toEqual([
      "巴洛克",
      "古典",
      "浪漫",
      "近现代",
    ]);
  });

  it("gives works of one year a lane each", () => {
    const parts = ["第一乐章", "第二乐章", "第三乐章 (Presto)"];
    const { strands } = toHarp(
      parts.map((part, index) => work(`m${index}`, "贝多芬", 1801, part)),
      2026,
    );
    expect(strands[0].notes.map(({ lane }) => lane).toSorted()).toEqual([
      0, 1, 2,
    ]);
    expect(strands[0].lanes).toBe(3);
    expect(strands[0].notes[2].part).toBe("第三乐章");
  });

  it("gives way to rows when the visitor chooses an order", () => {
    const items = [work("young", "贝多芬", 1820), work("old", "巴赫", 1720)];
    const page = (sort: "finished" | "year") =>
      renderToStaticMarkup(
        ItemGrid({
          category: "music",
          list: {
            items,
            query: { ...DEFAULT_LIST_QUERY, sort },
            total: 2,
            totalPages: 1,
            sizes: [],
            collections: [],
            filterValues: {
              types: ["CLASSICAL"],
              statuses: [],
              years: [],
              lacksYear: false,
              tags: [],
            },
          },
        }),
      );
    expect(page("finished")).toContain("从巴赫到贝多芬");
    const sorted = page("year");
    expect(sorted).not.toContain('class="strand"');
    expect(sorted.indexOf(">young<")).toBeLessThan(sorted.indexOf(">old<"));
  });

  it("names every work with its year, and links it", () => {
    const html = renderToStaticMarkup(
      Strings({
        items: [work("a", "巴赫", 1720), work("b", "贝多芬", null)],
        now: new Date("2026-12-29T00:00:00Z"),
      }),
    );
    expect(html).toContain("从巴赫到贝多芬");
    expect(html).toContain("，1720 年");
    expect(html).toContain("，年份不详");
    expect(html).toContain('href="/life/music/a00000000000"');
  });
});
