// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createPostCopyKeeper,
  readPostCopy,
  removePostCopy,
} from "@/features/post/components/post-local-copy";
import { isActionRedirect, isNetworkError } from "@/lib/local-copy";

const document_ = (text: string) =>
  JSON.stringify({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  });

describe("copy of an unsent post (FR-ADMIN-10)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    return () => vi.useRealTimers();
  });

  it("writes the latest text after a pause, with its version", () => {
    const keeper = createPostCopyKeeper("p1", { m0: "/media/0.jpg" });
    keeper.addMediaUrls({ m1: "/media/1.jpg" });
    keeper.keep("100", document_("one"), "Title");
    keeper.keep("100", document_("two"), "Title");
    expect(readPostCopy("p1")).toBeNull();

    vi.runAllTimers();
    expect(readPostCopy("p1")).toMatchObject({
      version: "100",
      title: "Title",
      document: { content: [{ content: [{ text: "two" }] }] },
      mediaUrls: { m0: "/media/0.jpg", m1: "/media/1.jpg" },
    });
  });

  it("writes at once when the page goes away", () => {
    const keeper = createPostCopyKeeper("p1");
    const stop = keeper.start();
    keeper.keep("100", document_("one"), "Title");
    window.dispatchEvent(new Event("pagehide"));

    expect(readPostCopy("p1")).not.toBeNull();
    stop();
  });

  it("cannot bring back text after a save", () => {
    const keeper = createPostCopyKeeper("p1");
    const stop = keeper.start();
    keeper.keep("100", document_("one"), "Title");
    keeper.clear();
    vi.runAllTimers();
    stop();

    expect(readPostCopy("p1")).toBeNull();
  });

  it("separates posts and ignores what it cannot read", () => {
    const keeper = createPostCopyKeeper("p1");
    keeper.keep("100", document_("one"), "Title");
    vi.runAllTimers();
    expect(readPostCopy("p2")).toBeNull();

    localStorage.setItem("unsaved:post:p2", "not json");
    expect(readPostCopy("p2")).toBeNull();

    removePostCopy("p1");
    expect(readPostCopy("p1")).toBeNull();
  });

  it("stays quiet when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const keeper = createPostCopyKeeper("p1");
    keeper.keep("100", document_("one"), "Title");

    expect(() => vi.runAllTimers()).not.toThrow();
  });

  it("recognises an action that succeeded and redirects", () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;push;/admin/moments;307;",
    });
    expect(isActionRedirect(redirect)).toBe(true);
    expect(isNetworkError(redirect)).toBe(false);
    expect(isActionRedirect(new TypeError("Failed to fetch"))).toBe(false);
  });

  it("tells a lost connection from a server error", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(new Error("500"))).toBe(false);
  });
});
