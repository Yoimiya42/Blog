import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
  usePathname: () => "/life/movies/abc123def456",
}));

import BlogNotFound from "@/app/(en)/(site)/(blog)/not-found";
import PersonalPrivacyPage from "@/app/(en)/(site)/(blog)/blog/privacy/page";
import { metadata as homeMetadata } from "@/app/(en)/(site)/page";
import { metadata as homePrivacyMetadata } from "@/app/(en)/(site)/privacy/page";
import PublicError from "@/app/(en)/error";
import { metadata as rootMetadata } from "@/app/(en)/layout";
import NotFound from "@/app/(en)/not-found";
import LifeError from "@/app/(zh)/error";
import { metadata as lifeRootMetadata } from "@/app/(zh)/layout";
import LifeNotFound from "@/app/(zh)/not-found";
import { BlogShell } from "@/components/layout/blog-shell";
import { LifeShell } from "@/components/layout/life-shell";
import { siteConfig } from "@/config/site";
import { LoginPanel } from "@/features/auth";
import { homeContent } from "@/features/home";
import { BLANK_FACTS } from "@/features/item/schema";
import {
  CollectionPage,
  ItemCard,
  ItemGrid,
  type PublicItem,
} from "@/features/item";

/** Everything that identifies the owner on the professional page. */
const OWNER_MARKS = [
  homeContent.identity?.name,
  homeContent.contact?.email,
  homeContent.contact?.githubUrl,
  homeContent.contact?.linkedinUrl,
].filter((mark): mark is string => Boolean(mark));

const film: PublicItem = {
  id: "abc123def456",
  type: "FILM",
  title: "活着",
  original: { title: "To Live", language: "en" },
  creator: "张艺谋",
  year: 1994,
  status: "DOING",
  pace: null,
  hours: null,
  category: "movies",
  facts: BLANK_FACTS,
  tags: [],
  score: 9,
  recommendation: "一家人的一生。",
  timesSeen: 2,
  viewings: [{ startedOn: null, finishedOn: "2025", city: "上海" }],
  cover: null,
  source: { name: "NeoDB", url: "https://neodb.social/movie/abc" },
};

const personalPages = {
  shell: () =>
    BlogShell({ brand: siteConfig.name, hasLife: true, children: null }),
  privacy: () => createElement(PersonalPrivacyPage),
  "blog not found": () => createElement(BlogNotFound),
  "not found": () => createElement(NotFound),
  error: () => createElement(PublicError, { reset: () => {} }),
  login: () => createElement(LoginPanel),
  "life shell": () =>
    LifeShell({ brand: siteConfig.name, hasLife: true, children: null }),
  "life movies": () =>
    ItemGrid({
      category: "movies",
      list: {
        items: [film],
        query: {
          type: null,
          status: "DOING",
          year: null,
          tag: null,
          sort: "score",
          page: 1,
        },
        total: 1,
        totalPages: 1,
        sizes: [{ category: "movies", size: 1 }],
        collections: [{ id: "abc123def456", title: "十佳" }],
        filterValues: {
          types: ["FILM"],
          statuses: ["DOING", "DONE"],
          years: [1994],
          lacksYear: false,
          tags: [],
        },
      },
    }),
  "life collection": () =>
    CollectionPage({
      collection: {
        id: "abc123def456",
        category: "movies",
        title: "十佳",
        description: "只选十部。",
        ranked: true,
        works: [{ item: film, note: "第一名。" }],
        siblings: [
          { id: "abc123def456", title: "十佳" },
          { id: "def456abc123", title: "想再看一遍" },
        ],
      },
    }),
  "life card": () => ItemCard({ category: "movies", item: film, over: false }),
  "life not found": () => createElement(LifeNotFound),
  "life error": () => createElement(LifeError, { reset: () => {} }),
};

describe("personal site identity (FR-SITE-02)", () => {
  it("has owner marks to look for", () => {
    expect(OWNER_MARKS.length).toBeGreaterThanOrEqual(2);
  });

  it.each(Object.entries(personalPages))(
    "%s names no owner and does not link to the homepage",
    (_name, page) => {
      const html = renderToStaticMarkup(page());

      for (const mark of OWNER_MARKS) {
        expect(html.toLowerCase()).not.toContain(mark.toLowerCase());
      }
      expect(html).not.toContain('href="/"');
    },
  );

  it("sets the site name and description without the owner's name", () => {
    const config = JSON.stringify(siteConfig).toLowerCase();

    for (const mark of OWNER_MARKS) {
      expect(config).not.toContain(mark.toLowerCase());
    }
  });

  it("never imports the homepage's content into a personal route", () => {
    const roots = [
      "(en)/(site)/(blog)",
      "(en)/login",
      "(en)/(admin)",
      "(zh)",
    ].map((path) => join(process.cwd(), "src", "app", path));
    const files = roots.flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((path) => /\.tsx?$/.test(path))
        .map((path) => join(root, path)),
    );

    expect(files.length).toBeGreaterThan(5);
    for (const path of files) {
      expect(readFileSync(path, "utf8"), path).not.toContain("@/features/home");
    }
  });
});

describe("search indexing (FR-SITE-03)", () => {
  it("blocks every page by default", () => {
    expect(rootMetadata.robots).toEqual({ index: false, follow: false });
    expect(lifeRootMetadata.robots).toEqual({ index: false, follow: false });
  });

  it("opts in the homepage and its privacy notice only", () => {
    expect(homeMetadata.robots).toEqual({ index: true, follow: true });
    expect(homePrivacyMetadata.robots).toEqual({ index: true, follow: true });
  });

  it("titles the homepage with the owner's name, not the personal site's", () => {
    expect(homeMetadata.title).toBe(homeContent.identity?.name);
  });
});
