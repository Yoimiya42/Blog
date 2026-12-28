import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/blog/privacy" }));

import PersonalPrivacyPage from "@/app/(en)/(site)/(blog)/blog/privacy/page";
import { BlogShell } from "@/components/layout/blog-shell";
import { siteConfig } from "@/config/site";
import { HomePrivacyPage, homeContent } from "@/features/home";

import { emptyHomeContent, fullHomeContent } from "../fixtures/home-content";

const homeNotice = renderToStaticMarkup(
  createElement(HomePrivacyPage, { content: fullHomeContent }),
);
const personalNotice = renderToStaticMarkup(createElement(PersonalPrivacyPage));

const internalLinks = (html: string) =>
  [...html.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1]);

describe("homepage privacy notice (FR-SITE-01)", () => {
  it("links to the homepage and itself only", () => {
    expect(new Set(internalLinks(homeNotice))).toEqual(
      new Set(["/", "/privacy"]),
    );
    expect(homeNotice).not.toContain("entrance-glyph");
  });

  it("names the owner and gives a contact", () => {
    expect(homeNotice).toContain("Test Person");
    expect(homeNotice).toContain('href="mailto:person@example.com"');
  });

  it("omits the contact section while the owner content is pending", () => {
    const html = renderToStaticMarkup(
      createElement(HomePrivacyPage, { content: emptyHomeContent }),
    );

    expect(html).toContain("<h1");
    expect(html).not.toContain("mailto:");
  });
});

describe("personal site privacy notice", () => {
  it("is the notice every personal page links to", () => {
    const shell = renderToStaticMarkup(
      BlogShell({ brand: "Test", hasLife: true, children: null }),
    );
    const footer = shell.slice(shell.indexOf("<footer"));

    expect(internalLinks(footer)).toEqual(["/blog/privacy"]);
  });

  it("gives a contact that is not the homepage's", () => {
    expect(personalNotice).toContain(
      `href="mailto:${siteConfig.contactEmail}"`,
    );
    expect(siteConfig.contactEmail).not.toBe(homeContent.contact?.email);
  });

  it("states how long backups are kept (ADR-0049)", () => {
    expect(personalNotice).toMatch(/each copy is deleted after 90 days/);
  });

  it("states the same log retention period as the homepage notice", () => {
    const period = /keeps those logs for ([^.]+)\./;

    expect(homeNotice.match(period)?.[1]).toBe("up to seven days");
    expect(personalNotice.match(period)?.[1]).toBe("up to seven days");
  });
});
