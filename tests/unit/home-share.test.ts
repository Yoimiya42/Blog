import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { metadata } from "@/app/(en)/(site)/page";
import { homeContent, homeShare } from "@/features/home";

const root = process.cwd();
const { image } = homeShare;

describe("homepage share metadata (FR-HOME-12)", () => {
  it("shares the homepage's own name, tagline, and image", () => {
    expect(metadata.metadataBase?.toString()).toBe(`${homeShare.origin}/`);
    expect(metadata.openGraph).toMatchObject({
      url: "/",
      title: homeContent.identity?.name,
      description: homeContent.identity?.tagline,
      images: [{ url: image.path, width: 1200, height: 630 }],
    });
  });

  it("ships a PNG of the declared size", () => {
    const png = readFileSync(join(root, "public", image.path));

    expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(image.width);
    expect(png.readUInt32BE(20)).toBe(image.height);
  });

  it("is declared by the homepage only", () => {
    const app = join(root, "src", "app");
    const files = readdirSync(app, { recursive: true, encoding: "utf8" });
    const sharing = files.filter(
      (path) =>
        /\.tsx?$/.test(path) &&
        /openGraph|twitter/.test(readFileSync(join(app, path), "utf8")),
    );

    expect(sharing).toEqual([join("(en)", "(site)", "page.tsx")]);
    expect(
      files.filter((path) => /(opengraph|twitter)-image/.test(path)),
    ).toEqual([]);
  });
});
