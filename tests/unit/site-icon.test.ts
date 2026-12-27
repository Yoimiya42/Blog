import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const app = join(process.cwd(), "src", "app");
const read = (name: string) => readFileSync(join(app, name));

/** Width, height, and colour type from a PNG header; type 6 has alpha. */
const pngHeader = (png: Buffer) => [
  png.readUInt32BE(16),
  png.readUInt32BE(20),
  png[25],
];

describe("site icon (FR-HOME-10)", () => {
  it("holds the browser-tab sizes in favicon.ico", () => {
    const ico = read("favicon.ico");
    const sizes = Array.from(
      { length: ico.readUInt16LE(4) },
      (_, index) => ico[6 + 16 * index],
    );

    expect(sizes).toEqual([16, 32, 48]);
  });

  it("has a large icon and an opaque home-screen icon", () => {
    expect(pngHeader(read("icon.png"))).toEqual([512, 512, 6]);
    // iOS paints transparent pixels black.
    expect(pngHeader(read("apple-icon.png"))).toEqual([180, 180, 2]);
  });

  it("is set by the image files alone", () => {
    const sources = readdirSync(app, { recursive: true, encoding: "utf8" })
      .filter((path) => /\.tsx?$/.test(path))
      .filter((path) => /\bicons:/.test(readFileSync(join(app, path), "utf8")));

    expect(sources).toEqual([]);
  });
});
