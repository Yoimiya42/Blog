// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/item/server/item.actions", () => ({
  createItemAction: vi.fn(),
  updateItemAction: vi.fn(),
  pickWorkAction: vi.fn(),
}));
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { ItemForm } from "@/features/item/components/item-form";
import {
  createItemAction,
  pickWorkAction,
  updateItemAction,
} from "@/features/item/server/item.actions";
import type { PickResult } from "@/features/item/server/item.service";

const OWN = {
  status: "DONE",
  score: "",
  recommendation: "",
  tags: "",
  experiences: [],
};

const COVER_UPLOAD = {
  path: "/api/media",
  altHeader: "X-Media-Alt",
  kindHeader: "X-Media-Kind",
  maxBytes: 100,
};

describe("item form (FR-ADMIN-12)", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  type FormProps = Parameters<typeof ItemForm>[0];
  const render = (item?: FormProps["item"]) =>
    act(async () =>
      root.render(
        createElement(ItemForm, {
          item,
          coverUpload: COVER_UPLOAD,
          tagLimit: 10,
          tagSuggestions: [],
        }),
      ),
    );
  /** A field of the entry, or of its newest viewing. */
  const field = (name: string) =>
    container.querySelector<HTMLInputElement>(
      `[name="${name}"], [name^="${name}-"]`,
    );
  const type = (name: string, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(field(name), value);
      field(name)!.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const press = (text: string) =>
    act(async () => {
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === text)!
        .click();
    });
  const submit = () =>
    act(async () => {
      field("title")!.form!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

  const NEODB_FILM = {
    type: "Movie",
    uuid: "3lfsaPPZ1kXX09dPlzU2YQ",
    url: "/movie/3lfsaPPZ1kXX09dPlzU2YQ",
    display_title: "花样年华",
  };
  const FILL = {
    type: "DOCUMENTARY",
    title: "花样年华",
    originalTitle: "花樣年華",
    originalLanguage: "yue",
    creator: "王家卫",
    year: "2000",
  };
  const WORK = {
    source: "NEODB" as const,
    externalId: NEODB_FILM.uuid,
    url: "https://neodb.social/movie/3lfsaPPZ1kXX09dPlzU2YQ",
  };
  const respond = (body: unknown, status = 200) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(body), { status })),
    );
  const search = async (title: string) => {
    const input = container.querySelector<HTMLInputElement>(
      'input[type="search"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, title);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      input.form!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
  };
  const choose = (title: string) =>
    act(async () => {
      [...container.querySelectorAll<HTMLButtonElement>("li button")]
        .find((button) => button.textContent!.startsWith(title))!
        .click();
    });

  it("fills a new entry and sends the work by id", async () => {
    respond({ data: [NEODB_FILM] });
    vi.mocked(pickWorkAction).mockResolvedValue({
      ok: true,
      work: WORK,
      fill: FILL,
    });
    vi.mocked(createItemAction).mockResolvedValue({ fieldErrors: {} });
    await render();
    await search("花样");
    await choose("花样年华");

    expect(vi.mocked(pickWorkAction).mock.lastCall).toEqual([
      "NEODB",
      WORK.externalId,
      null,
    ]);
    for (const [name, value] of Object.entries(FILL)) {
      expect(field(name)!.value, name).toBe(value);
    }
    expect(document.activeElement?.textContent).toMatch(/^Filled/);

    await type("creator", "Wong Kar-wai");
    await submit();
    const data = vi.mocked(createItemAction).mock.lastCall![1];
    expect(data.get("work")).toBe("pick");
    expect(data.get("workId")).toBe(WORK.externalId);
    expect(data.get("filled")).toBe(
      "type,title,originalTitle,originalLanguage,year",
    );
  });

  it("opens a known work, unless that would lose text", async () => {
    respond({ data: [NEODB_FILM] });
    vi.mocked(pickWorkAction).mockResolvedValue({
      ok: false,
      reason: "listed",
      itemId: "abc123def456",
    });
    await render();
    await search("花样");
    await choose("花样年华");
    expect(push).toHaveBeenCalledWith("/admin/life/abc123def456");

    push.mockClear();
    await press("8");
    await choose("花样年华");
    expect(push).not.toHaveBeenCalled();
    expect(
      container.querySelector('a[href="/admin/life/abc123def456"]'),
    ).not.toBeNull();
  });

  it("keeps text typed while the picked work is on its way", async () => {
    respond({ data: [NEODB_FILM] });
    let answer: (result: PickResult) => void = () => {};
    vi.mocked(pickWorkAction).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    await render();
    await search("花样");
    await choose("花样年华");
    await type("creator", "Typed");
    await press("8");
    await act(async () => answer({ ok: true, work: WORK, fill: FILL }));

    expect(field("creator")!.value).toBe("Typed");
    expect(field("score")!.value).toBe("8");
    expect(field("title")!.value).toBe("花样年华");
  });

  it("hides old results while a new search runs", async () => {
    respond({ data: [NEODB_FILM] });
    await render();
    await search("花样");
    expect(container.querySelectorAll("li")).toHaveLength(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    await search("繁花");
    expect(container.querySelectorAll("li")).toHaveLength(0);
  });

  it("leaves the entry to be typed when the search fails", async () => {
    respond({}, 429);
    await render();
    await search("花样年华");
    expect(container.textContent).toContain("NeoDB is busy.");

    await press("Type it by hand");
    expect(field("title")!.value).toBe("花样年华");
    expect(document.activeElement).toBe(field("title"));
  });

  const chooseCover = (file: File) =>
    act(async () => {
      const input =
        container.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [file],
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

  it("uploads a chosen cover with the save, and only once", async () => {
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:cover",
      revokeObjectURL: () => {},
    });
    respond({ id: "m1", url: "/media/m1.jpg" }, 201);
    vi.mocked(createItemAction).mockResolvedValue({
      fieldErrors: { year: "Enter a year" },
    });
    await render();
    await type("title", "活着");
    await chooseCover(new File(["x"], "a.jpg", { type: "image/jpeg" }));
    expect(container.querySelector('img[src="blob:cover"]')).not.toBeNull();
    expect(fetch).not.toHaveBeenCalled();

    await submit();
    await submit();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetch).mock.calls[0][1]?.headers).toMatchObject({
      "X-Media-Kind": "COVER",
      "X-Media-Alt": encodeURIComponent("活着"),
    });
    const data = vi.mocked(createItemAction).mock.lastCall![1];
    expect([data.get("cover"), data.get("coverId")]).toEqual(["upload", "m1"]);
  });

  it("saves nothing when the chosen cover is refused", async () => {
    vi.mocked(createItemAction).mockClear();
    await render();
    await type("title", "活着");
    await chooseCover(new File(["x".repeat(101)], "a.jpg"));
    await submit();

    expect(createItemAction).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Not saved. Cover: Max 50 MB");
    expect(field("title")!.value).toBe("活着");

    await press("Undo");
    await submit();
    expect(createItemAction).toHaveBeenCalledTimes(1);
  });

  it("drops the link of an entry on request", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({ fieldErrors: {} });
    await render({
      id: "abc123def456",
      version: "7",
      values: { ...FILL, ...OWN },
      work: WORK,
      coverUrl: null,
    });
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="Remove the link"]')!
        .click(),
    );
    await submit();
    const data = vi.mocked(updateItemAction).mock.lastCall![2];
    expect([data.get("work"), data.get("workId")]).toEqual(["remove", null]);
  });

  it("scores with one tap and clears with a second", async () => {
    await render();
    await press("8");
    expect(field("score")!.value).toBe("8");

    await press("8");
    expect(field("score")!.value).toBe("");
  });

  it("asks for the date of the status and never hides a typed one", async () => {
    await render();
    expect(field("finishedOn")).not.toBeNull();
    expect(field("startedOn")).toBeNull();

    await press("In progress");
    expect(field("finishedOn")).toBeNull();
    await type("startedOn", "2025");

    await press("Done");
    expect(field("startedOn")!.value).toBe("2025");
    expect(field("finishedOn")).not.toBeNull();

    // Emptied while editing, the field stays until the status changes.
    await type("startedOn", "");
    expect(field("startedOn")).not.toBeNull();
    await press("Wishlist");
    expect(field("startedOn")).toBeNull();
    expect(field("city")).toBeNull();
  });

  const sent = (action: typeof createItemAction | typeof updateItemAction) =>
    JSON.parse(
      String(
        (vi.mocked(action).mock.lastCall!.at(-1) as FormData).get(
          "experiences",
        ),
      ),
    ) as Record<string, string>[];
  const seenTwice = {
    id: "abc123def456",
    version: "7",
    values: {
      ...FILL,
      ...OWN,
      experiences: [
        { id: "b", startedOn: "", finishedOn: "2025", city: "Leeds" },
        { id: "a", startedOn: "", finishedOn: "2020", city: "" },
      ],
    },
    work: null,
    coverUrl: null,
  };

  it("adds a viewing dated today on top and keeps the others", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 23, 30), toFake: ["Date"] });
    vi.mocked(updateItemAction).mockResolvedValue({ fieldErrors: {} });
    await render(seenTwice);
    await press("Add a viewing today");
    await submit();
    vi.useRealTimers();

    expect(sent(updateItemAction)).toEqual([
      { id: "", startedOn: "", finishedOn: "2026-12-28", city: "" },
      ...seenTwice.values.experiences,
    ]);
  });

  it("deletes one viewing and keeps the keyboard in place", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({ fieldErrors: {} });
    await render(seenTwice);
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('[aria-label="Delete viewing 2"]')!
        .click(),
    );
    expect(document.activeElement?.textContent).toBe("Add a viewing today");
    await submit();
    expect(sent(updateItemAction)).toEqual([seenTwice.values.experiences[1]]);
  });

  it("keeps an error with its viewing when the rows move", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({
      fieldErrors: { "experiences.1.finishedOn": "No such date." },
    });
    await render(seenTwice);
    await submit();
    await press("Add a viewing today");

    const invalid = container.querySelectorAll('[aria-invalid="true"]');
    expect(invalid).toHaveLength(1);
    expect((invalid[0] as HTMLInputElement).value).toBe("2020");
  });

  it("records no viewing by switching the status back and forth", async () => {
    vi.mocked(createItemAction).mockResolvedValue({ fieldErrors: {} });
    await render();
    for (const status of ["In progress", "Wishlist", "Done", "Dropped"]) {
      await press(status);
    }
    await press("Done");
    await submit();
    expect(sent(createItemAction)).toHaveLength(1);

    await press("Wishlist");
    await submit();
    expect(sent(createItemAction)).toEqual([]);

    // A second start leaves the finished viewing alone.
    await act(async () => root.unmount());
    root = createRoot(container);
    vi.mocked(updateItemAction).mockResolvedValue({ fieldErrors: {} });
    await render(seenTwice);
    await press("In progress");
    await type("startedOn", "2026");
    await submit();
    expect(sent(updateItemAction)).toEqual([
      { id: "", startedOn: "2026", finishedOn: "", city: "" },
      ...seenTwice.values.experiences,
    ]);
  });

  it("keeps the text when a stale edit is refused", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({
      fieldErrors: {},
      formError: "Changed somewhere else.",
    });
    const values = {
      type: "FILM",
      title: "Old",
      originalTitle: "",
      originalLanguage: "",
      creator: "",
      year: "",
      status: "DONE",
      score: "",
      recommendation: "",
      tags: "",
      experiences: [],
    };
    await render({
      id: "abc123def456",
      version: "7",
      values,
      work: null,
      coverUrl: null,
    });
    await type("title", "Typed");
    await submit();

    const [id, , data] = vi.mocked(updateItemAction).mock.calls[0];
    expect([id, data.get("version"), data.get("title")]).toEqual([
      "abc123def456",
      "7",
      "Typed",
    ]);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Changed somewhere else.",
    );
    expect(field("title")!.value).toBe("Typed");
  });

  it("keeps the text without a connection, and shows a field error", async () => {
    vi.mocked(createItemAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await render();
    await type("title", "Offline");
    await submit();
    expect(container.textContent).toContain("Not sent.");
    expect(field("title")!.value).toBe("Offline");

    vi.mocked(createItemAction).mockResolvedValueOnce({
      fieldErrors: { "experiences.0.finishedOn": "No such date." },
    });
    await submit();
    expect(field("title")!.value).toBe("Offline");
    expect(document.activeElement).toBe(field("finishedOn"));
  });
});
