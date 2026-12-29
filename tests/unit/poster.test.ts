import { describe, expect, it } from "vitest";

import {
  inkOn,
  strongestColour,
} from "@/features/item/components/public/cover-colour";
import { linesOf } from "@/features/item/components/public/poster/lines";

const sizesOf = (count: number, most: number, ranked = true) => {
  const lines: number[] = [];
  for (const { line } of linesOf(count, most, ranked)) {
    lines[line] = (lines[line] ?? 0) + 1;
  }
  return lines;
};

describe("poster (#235)", () => {
  it("sets ten works as on the owner's prototype", () => {
    expect(sizesOf(10, 4)).toEqual([1, 2, 3, 4]);
    expect(sizesOf(10, 3)).toEqual([1, 2, 2, 2, 3]);
  });

  it.each([3, 4])("never makes a work larger than a better one", (most) => {
    for (let count = 1; count <= 100; count += 1) {
      const lines = sizesOf(count, most);
      expect(lines.reduce((sum, size) => sum + size)).toBe(count);
      expect(lines).toEqual(lines.toSorted((one, other) => one - other));
      expect(Math.max(...lines)).toBeLessThanOrEqual(most);
      // Every work knows how many share its line.
      for (const { across, line } of linesOf(count, most, true)) {
        expect(across).toBe(lines[line]);
      }
    }
  });

  it("fills every line without ranks", () => {
    expect(sizesOf(10, 4, false)).toEqual([3, 3, 4]);
    expect(sizesOf(10, 3, false)).toEqual([2, 2, 3, 3]);
    expect(sizesOf(1, 4, false)).toEqual([1]);
  });

  it("names a picture by its strongest hue, not by the mean of all", () => {
    const pixels = (...rgb: number[][]) =>
      rgb.flatMap((pixel) => [...pixel, 255]);
    const red = [200, 40, 30];
    const green = [40, 120, 60];
    expect(strongestColour(pixels(red, red, green))).toEqual(red);
    // Red on both sides of hue 0 is one colour.
    expect(strongestColour(pixels([200, 40, 50], [200, 50, 40]))).toEqual([
      200, 45, 45,
    ]);
    // A little colour names a grey picture; none leaves it grey.
    expect(strongestColour(pixels([90, 90, 90], [90, 90, 90], red))).toEqual(
      red,
    );
    expect(strongestColour(pixels([90, 90, 90], [110, 110, 110]))).toEqual([
      100, 100, 100,
    ]);
  });

  it("prints a title in the ink that reads better", () => {
    expect(inkOn([255, 255, 255])).toBe("black");
    expect(inkOn([200, 60, 50])).toBe("white");
    expect(inkOn([230, 180, 40])).toBe("black");
    // The middle grey, where both have 4.5:1.
    expect(inkOn([110, 110, 110])).toBe("white");
    expect(inkOn([125, 125, 125])).toBe("black");
  });
});
