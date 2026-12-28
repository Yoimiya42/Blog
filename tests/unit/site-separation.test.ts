import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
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
import LifeMoviesPage from "@/app/(zh)/life/movies/page";
import LifeNotFound from "@/app/(zh)/not-found";
import { BlogShell } from "@/components/layout/blog-shell";
import { LifeShell } from "@/components/layout/life-shell";
import { siteConfig } from "@/config/site";
import { LoginPanel } from "@/features/auth";
import { homeContent } from "@/features/home";

/** Everything that identifies the owner on the professional page. */
const OWNER_MARKS = [
  homeContent.identity?.name,
  homeContent.contact?.email,
  homeContent.contact?.githubUrl,
  homeContent.contact?.linkedinUrl,
].filter((mark): mark is string => Boolean(mark));

const personalPages = {
  shell: () => BlogShell({ brand: siteConfig.name, children: null }),
  privacy: () => createElement(PersonalPrivacyPage),
  "blog not found": () => createElement(BlogNotFound),
  "not found": () => createElement(NotFound),
  error: () => createElement(PublicError, { reset: () => {} }),
  login: () => createElement(LoginPanel),
  "life shell": () => LifeShell({ brand: siteConfig.name, children: null }),
  "life movies": () => createElement(LifeMoviesPage),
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
