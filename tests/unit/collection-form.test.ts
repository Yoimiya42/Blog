// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/item/server/collection.actions", () => ({
  createCollectionAction: vi.fn(),
  updateCollectionAction: vi.fn(),
  addSongsAction: vi.fn(),
}));

import { CollectionForm } from "@/features/item/components/collection-form";
import {
  addSongsAction,
  createCollectionAction,
  updateCollectionAction,
} from "@/features/item/server/collection.actions";

const work = (id: string, type: "FILM" | "BOOK" = "FILM") => ({
  id,
  type,
  title: `Title ${id}`,
  originalTitle: null,
  creator: null,
  year: 2000,
});
const WORKS = [work("a"), work("b"), work("c"), work("d", "BOOK")];
const STORED = {
  id: "abc123def456",
  version: "7",
  values: {
    category: "movies",
    title: "Ten",
    description: "",
    ranked: true,
    entries: [
      { itemId: "a", note: "" },
      { itemId: "b", note: "Second" },
      { itemId: "c", note: "" },
    ],
  },
};
const COPY = "unsaved:collection:abc123def456";

describe("collection form (FR-ADMIN-34)", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const render = (collection?: typeof STORED) =>
    act(async () =>
      root.render(createElement(CollectionForm, { collection, works: WORKS })),
    );
  const labelled = (label: string) =>
    document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
  const click = (element: Element) =>
    act(async () => (element as HTMLElement).click());
  const button = (text: string) =>
    [...document.querySelectorAll("button")].find(
      (one) => one.textContent === text,
    )!;
  const type = (element: Element, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const submit = () =>
    act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
  const sent = (
    action: typeof updateCollectionAction | typeof createCollectionAction,
  ) => vi.mocked(action).mock.lastCall!.at(-1) as FormData;
  const order = () =>
    [...container.querySelectorAll("[data-work]")].map((row) =>
      row.getAttribute("data-work"),
    );

  it("moves works by button and keeps the keyboard on them", async () => {
    vi.mocked(updateCollectionAction).mockResolvedValue({ fieldErrors: {} });
    await render(STORED);
    await click(labelled("Move Title c up"));
    expect(order()).toEqual(["a", "c", "b"]);
    expect(document.activeElement).toBe(labelled("Move Title c up"));
    expect(container.querySelector('[role="status"]')!.textContent).toBe(
      "Title c: 2 of 3",
    );

    // At the top its button is disabled, so the other one takes the focus.
    await click(labelled("Move Title c up"));
    expect(order()).toEqual(["c", "a", "b"]);
    expect(document.activeElement).toBe(labelled("Move Title c down"));

    await click(labelled("Remove Title a"));
    await type(labelled("Note on Title c"), "First");
    await submit();
    expect(
      JSON.parse(String(sent(updateCollectionAction).get("entries"))),
    ).toEqual([
      { itemId: "c", note: "First" },
      { itemId: "b", note: "Second" },
    ]);
  });

  it("offers only works of the category that are not in it yet", async () => {
    vi.mocked(createCollectionAction).mockResolvedValue({ fieldErrors: {} });
    await render();
    const options = () =>
      [...document.querySelectorAll("[cmdk-item]")].map(
        (option) => option.getAttribute("data-value") ?? "",
      );
    await click(button("Add works"));
    expect(options()).toEqual(["a", "b", "c"]);
    await click(document.querySelector('[cmdk-item][data-value="b"]')!);
    expect(options()).toEqual(["a", "c"]);
    expect(order()).toEqual(["b"]);

    // The category is fixed while a work belongs to it.
    expect((button("书籍") as HTMLButtonElement).disabled).toBe(true);
    await click(labelled("Remove Title b"));
    await click(button("书籍"));
    await submit();
    const data = sent(createCollectionAction);
    expect([data.get("category"), data.get("ranked")]).toEqual(["books", "1"]);
  });

  it("keeps an unsent collection on the device and can discard it", async () => {
    const reopen = async (collection = STORED) => {
      await act(async () => window.dispatchEvent(new Event("pagehide")));
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(collection);
    };
    await render(STORED);
    await click(labelled("Move Title c up"));
    await reopen();
    expect(order()).toEqual(["a", "c", "b"]);
    expect(container.textContent).toContain("Unsaved collection restored.");
    await click(button("Discard"));
    expect(order()).toEqual(["a", "b", "c"]);
    expect(localStorage.getItem(COPY)).toBeNull();

    await click(labelled("Move Title c up"));
    await reopen({ ...STORED, version: "8" });
    expect(order()).toEqual(["a", "b", "c"]);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    await click(button("Keep the server’s"));
    expect(localStorage.getItem(COPY)).toBeNull();
  });

  it("pastes song links, and says what did not work", async () => {
    vi.mocked(createCollectionAction).mockResolvedValue({ fieldErrors: {} });
    const song = (id: string) => ({ ...work(id), type: "SONG" as const });
    vi.mocked(addSongsAction).mockResolvedValueOnce({
      ok: true,
      songs: [song("s2"), song("s1")],
      missing: ["33333"],
    });
    const paste = async (text: string) => {
      const field = labelled("Song links");
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLTextAreaElement.prototype,
          "value",
        )!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await click(button("Add songs"));
    };
    const alert = () => document.querySelector('[role="alert"]')?.textContent;
    const link = (id: string) => `https://music.apple.com/cn/song/x/${id}`;

    await render();
    expect(button("Paste links")).toBeUndefined();
    await click(button("音乐"));
    await click(button("Paste links"));
    await paste("https://music.apple.com/cn/playlist/x/pl.1");
    expect(alert()).toContain("None of these links");
    expect(addSongsAction).not.toHaveBeenCalled();

    await paste(`${link("22222")}\n${link("11111")}\n${link("33333")}`);
    expect(vi.mocked(addSongsAction).mock.lastCall![0]).toEqual([
      "22222",
      "11111",
      "33333",
    ]);
    expect(alert()).toBe("Unknown to Apple Music: 33333");
    expect(order()).toEqual(["s2", "s1"]);

    // The same songs again change nothing.
    vi.mocked(addSongsAction).mockResolvedValueOnce({
      ok: true,
      songs: [song("s1")],
      missing: [],
    });
    await paste(link("11111"));
    expect(order()).toEqual(["s2", "s1"]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();

    await submit();
    expect(
      JSON.parse(String(sent(createCollectionAction).get("entries"))),
    ).toEqual([
      { itemId: "s2", note: "" },
      { itemId: "s1", note: "" },
    ]);
  });

  it("puts an error at its work after the works moved", async () => {
    vi.mocked(updateCollectionAction).mockResolvedValue({
      fieldErrors: { "entries.1.note": "Max 200 characters" },
    });
    await render(STORED);
    await submit();
    await click(labelled("Move Title b up"));
    expect(labelled("Note on Title b").getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(container.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1);
  });

  it("does not save on Enter", async () => {
    await render(STORED);
    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      labelled("Note on Title a").dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
  });
});
