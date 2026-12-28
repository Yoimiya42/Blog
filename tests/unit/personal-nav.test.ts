import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { path } = vi.hoisted(() => ({ path: { current: "/blog" } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

import { PersonalNav } from "@/components/layout/personal-nav";
import type { PersonalLocale } from "@/config/navigation";

/** `href current label` of every link on a page. */
function links(
  pathname: string,
  locale: PersonalLocale = "en",
  hasLife = true,
) {
  path.current = pathname;
  const html = renderToStaticMarkup(
    createElement(PersonalNav, { hasLife, locale }),
  );

  return [...html.matchAll(/<a([^>]*)>([^<]*)</g)].map(([, tag, label]) =>
    [
      /href="([^"]*)"/.exec(tag)![1],
      /aria-current="([^"]*)"/.exec(tag)?.[1] ?? "-",
      label,
    ].join(" "),
  );
}

describe("personal navigation (FR-SITE-06)", () => {
  it("links the three sections in the language of the page", () => {
    expect(links("/blog")).toEqual([
      "/blog page Writing",
      "/moments - Moments",
      "/life/movies - Life",
    ]);
    expect(links("/life/movies", "zh-Hans")).toEqual([
      "/blog - 博客",
      "/moments - 动态",
      "/life/movies page 生活",
    ]);
  });

  it.each([
    ["/blog/a-post", "/blog"],
    ["/blog/tags/x", "/blog"],
    ["/moments", "/moments"],
    ["/life/movies/abc123def456", "/life/movies"],
    ["/life/books", "/life/movies"],
    ["/blog/privacy", undefined],
    ["/blogger", undefined],
  ])("marks one section on %s", (pathname, section) => {
    const marked = links(pathname).filter((link) => !link.includes(" - "));
    expect(marked.map((link) => link.split(" ")[0])).toEqual(
      section ? [section] : [],
    );
  });

  it("leaves out an empty life list", () => {
    expect(links("/moments", "en", false)).toEqual([
      "/blog - Writing",
      "/moments page Moments",
    ]);
  });
});
