import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));

import {
  AdminHeaderNav,
  AdminTabBar,
  isCurrentPage,
} from "@/features/auth/components/admin-nav";

const links = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

describe("admin navigation (FR-ADMIN-31)", () => {
  beforeEach(() => pathname.mockReturnValue("/admin"));

  it("offers the same pages in the header and in the phone tab bar", () => {
    const header = renderToStaticMarkup(createElement(AdminHeaderNav));
    const tabs = renderToStaticMarkup(createElement(AdminTabBar));

    expect(links(tabs)).toEqual(links(header));
    expect(links(tabs)).toHaveLength(6);
  });

  it("marks one current page, also below it", () => {
    expect(isCurrentPage("/admin", "/admin")).toBe(true);
    expect(isCurrentPage("/admin", "/admin/media")).toBe(false);
    expect(isCurrentPage("/admin/moments", "/admin/moments/42")).toBe(true);

    pathname.mockReturnValue("/admin/moments/42");
    const tabs = renderToStaticMarkup(createElement(AdminTabBar));
    expect(tabs.split('aria-current="page"').length - 1).toBe(1);
  });

  it.each([
    ["/admin/posts", true],
    ["/admin/posts/42", false],
    ["/admin/posts/42/preview", false],
    ["/admin/life", true],
    ["/admin/life/new", false],
  ])("at %s shows the tab bar: %s", (path, shown) => {
    pathname.mockReturnValue(path);

    expect(renderToStaticMarkup(createElement(AdminTabBar)) !== "").toBe(shown);
  });
});
