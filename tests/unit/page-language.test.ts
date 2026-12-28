import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/life/movies",
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));
// The Chinese layout asks the database what its navigation shows.
vi.mock("@/features/item", () => ({ hasPublicItems: async () => true }));

import EnglishRootLayout from "@/app/(en)/layout";
import ChineseRootLayout from "@/app/(zh)/layout";

const app = join(process.cwd(), "src", "app");
type Layout = (props: {
  children: ReactNode;
}) => ReactNode | Promise<ReactNode>;
const render = async (layout: unknown) =>
  renderToStaticMarkup(await (layout as Layout)({ children: "content" }));

describe("page language (ADR-0047)", () => {
  it("declares Chinese below /life and English elsewhere", async () => {
    expect(await render(EnglishRootLayout)).toMatch(/^<html lang="en">/);
    expect(await render(ChineseRootLayout)).toMatch(/^<html lang="zh-Hans">/);
  });

  it("keeps every page under one of the two root layouts", () => {
    // A layout above the groups would give both the same language.
    expect(existsSync(join(app, "layout.tsx"))).toBe(false);

    const pages = readdirSync(app, { recursive: true, encoding: "utf8" })
      .map((path) => path.replaceAll("\\", "/"))
      .filter((path) => /(^|\/)page\.tsx$/.test(path));
    const chinese = pages.filter((path) => path.startsWith("(zh)/"));

    expect(pages.every((path) => /^\((en|zh)\)\//.test(path))).toBe(true);
    expect(chinese.length).toBeGreaterThan(0);
    expect(chinese.every((path) => path.startsWith("(zh)/life/"))).toBe(true);
    // Route groups are not part of the address; `/admin/life` is English.
    expect(
      pages.some((path) => /^\(en\)\/(\([^/]+\)\/)*life\//.test(path)),
    ).toBe(false);
  });

  it("marks the English parts of the Chinese shell", async () => {
    const html = await render(ChineseRootLayout);

    expect(html).toMatch(/<a[^>]*lang="en"[^>]*>Yoimiya/);
    expect(html).toContain('hrefLang="en"');
  });
});
