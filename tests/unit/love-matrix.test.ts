import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PublicItem } from "@/features/item";
import {
  layOut,
  loveWeight,
} from "@/features/item/components/public/games/love";
import { LoveMatrix } from "@/features/item/components/public/games/love-matrix";
import {
  LongRun,
  timeSpan,
} from "@/features/item/components/public/games/long-run";
import { BLANK_FACTS } from "@/features/item/schema";

const NOW = new Date("2026-12-28T12:00:00Z");
const game = (id: string, patch: Partial<PublicItem> = {}): PublicItem => ({
  id: id.padEnd(12, "0"),
  type: "GAME",
  category: "games",
  title: id,
  original: null,
  creator: null,
  year: null,
  status: "DONE",
  pace: null,
  score: 8,
  hours: null,
  facts: BLANK_FACTS,
  tags: [],
  recommendation: "",
  timesSeen: 1,
  viewings: [],
  cover: null,
  source: null,
  ...patch,
});

describe("love matrix (#233)", () => {
  it("lets the score decide, and hours only between equal scores", () => {
    expect(loveWeight(9, null, false) / loveWeight(8, null, false)).toBeCloseTo(
      1.75,
    );
    expect(loveWeight(9, 9_999, false)).toBeLessThan(loveWeight(10, 1, false));
    expect(loveWeight(8, 400, false)).toBeGreaterThan(loveWeight(8, 4, false));
    // The hours of a game without an end do not compare.
    expect(loveWeight(8, 4_000, true)).toBe(loveWeight(8, null, false));
  });

  it.each([1.75, 0.25])("fills a board of %d without gaps", (ratio) => {
    const weights = [9, 7, 7, 5, 4, 4, 3, 2, 2, 1, 1, 1];
    const tiles = layOut(weights, ratio);
    const area = ({ width, height }: (typeof tiles)[number]) => width * height;
    const total = weights.reduce((sum, weight) => sum + weight, 0);

    tiles.forEach((tile, index) => {
      expect(area(tile) / 10_000).toBeCloseTo(weights[index] / total, 6);
      expect(tile.left + tile.width).toBeLessThanOrEqual(100.001);
      expect(tile.top + tile.height).toBeLessThanOrEqual(100.001);
      // As near to a square as the others allow.
      const shape = (tile.width * ratio) / tile.height;
      expect(Math.max(shape, 1 / shape)).toBeLessThan(3);
    });
    expect(layOut([], ratio)).toEqual([]);
  });

  it("puts the most loved first and names what has no score", () => {
    const html = renderToStaticMarkup(
      LoveMatrix({
        items: [
          game("eight", { tags: ["剧情", "手感", "陪伴"] }),
          game("ten", { score: 10 }),
          game("wish", { status: "WISHLIST", score: null }),
          game("unscored", { score: null }),
        ],
      }),
    );
    expect(html.indexOf(">ten<")).toBeLessThan(html.indexOf(">eight<"));
    expect(html).toContain("剧情、手感<");
    expect(html).toContain("还没打分的");
    expect(html).toContain("unscored");
  });
});

describe("long-running games (FR-LIFE-15)", () => {
  it.each([
    ["2023-04-26", null, "3 年 8 个月"],
    ["2024-01", "2025-01", "1 年"],
    ["2026-12", null, "不到一个月"],
    ["2020", "2022", "2 年"],
  ])("spans %s to %s", (from, to, span) => {
    expect(timeSpan(from, to, NOW)).toBe(span);
  });

  it("has a bar for each period and leaves out ordinary games", () => {
    const period = (startedOn: string, finishedOn: string | null) => ({
      startedOn,
      finishedOn,
      city: null,
    });
    const html = renderToStaticMarkup(
      LongRun({
        now: NOW,
        items: [
          game("back", {
            pace: "MAIN",
            status: "DOING",
            viewings: [period("2025-01", null), period("2021", "2022")],
          }),
          game("left", {
            pace: "CASUAL",
            viewings: [period("2022-08", "2023-02")],
          }),
          game("ordinary", { viewings: [period("2020", "2021")] }),
        ],
      })!,
    );
    expect(html.match(/long-run__bar"/g)).toHaveLength(3);
    expect(html.match(/data-main/g)).toHaveLength(1);
    expect(html).toContain("主力，1 年 11 个月，8 分");
    expect(html).toContain("退游，6 个月，8 分");
    expect(html).not.toContain("ordinary");
    expect(LongRun({ items: [game("ordinary")], now: NOW })).toBeNull();
  });

  it("does not run a game left without a date up to today", () => {
    const html = renderToStaticMarkup(
      LongRun({
        now: NOW,
        items: [
          game("left", {
            pace: "MAIN",
            viewings: [{ startedOn: "2023", finishedOn: null, city: null }],
          }),
        ],
      })!,
    );
    expect(html).toContain("width:max(0.75rem, 0%)");
    expect(html).toContain("<span>退游，8 分</span>");
  });
});
