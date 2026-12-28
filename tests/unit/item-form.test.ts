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
import { BLANK_FACTS } from "@/features/item/schema";
import type { PickResult } from "@/features/item/server/item.service";

const OWN = {
  ...BLANK_FACTS,
  status: "DONE",
  pace: "",
  hours: "",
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
    localStorage.clear();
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

  it("lets the type follow the search until a type is chosen", async () => {
    respond({ data: [NEODB_FILM] });
    vi.mocked(pickWorkAction).mockResolvedValue({
      ok: false,
      reason: "listed",
      itemId: "abc123def456",
    });
    const pickType = (label: string) =>
      act(async () => {
        const [group] = [
          ...container.querySelectorAll('[aria-labelledby="item-type-label"]'),
        ];
        [...group.querySelectorAll("button")]
          .find((button) => button.textContent === label)!
          .click();
      });
    await render();
    await press("Book");
    expect(field("type")!.value).toBe("BOOK");
    expect(container.textContent).toContain("Add a reading today");
    expect(container.textContent).toContain("First published");

    // The type alone is no text to lose.
    push.mockClear();
    await search("活着");
    await choose("花样年华");
    expect(push).toHaveBeenCalledOnce();

    await pickType("Series");
    await press("Anime");
    expect(field("type")!.value).toBe("SERIES");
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

  it("fills an old entry again from its own work, in one step", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({ fieldErrors: {} });
    vi.mocked(pickWorkAction).mockResolvedValue({
      ok: true,
      work: WORK,
      fill: { ...FILL, country: "中国香港", cast: "梁朝伟" },
    });
    await render({
      id: "abc123def456",
      version: "7",
      values: { ...OWN, ...FILL, type: "FILM", cast: "张曼玉" },
      work: WORK,
      coverUrl: null,
    });
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(
          '[aria-label="Fill empty fields from NeoDB"]',
        )!
        .click(),
    );
    expect(vi.mocked(pickWorkAction).mock.lastCall).toEqual([
      "NEODB",
      WORK.externalId,
      "abc123def456",
    ]);
    // The typed cast stays; only the empty country is filled.
    expect([field("country")!.value, field("cast")!.value]).toEqual([
      "中国香港",
      "张曼玉",
    ]);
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

  it("asks for no date of a song, and keeps one that was added", async () => {
    vi.mocked(createItemAction).mockResolvedValue({ fieldErrors: {} });
    await render();
    await press("Song");
    expect(field("finishedOn")).toBeNull();
    await submit();
    expect(sent(createItemAction)).toEqual([]);

    await press("Add a listening today");
    await type("city", "香港");
    await submit();
    expect(sent(createItemAction)).toMatchObject([{ city: "香港" }]);
  });

  it("asks for the programme of a classical track only", async () => {
    vi.mocked(createItemAction).mockResolvedValue({ fieldErrors: {} });
    await render();
    await press("Song");
    expect(field("catalogue")).toBeNull();
    await press("Classical");
    expect(container.textContent).toContain("Composer");
    await type("title", "第十四钢琴奏鸣曲");
    await type("catalogue", "Op. 27 No. 2");
    await submit();
    const data = vi.mocked(createItemAction).mock.lastCall![1];
    expect([data.get("type"), data.get("catalogue")]).toEqual([
      "CLASSICAL",
      "Op. 27 No. 2",
    ]);
  });

  describe("a long-running game (FR-LIFE-15)", () => {
    const toggle = () =>
      act(async () =>
        container.querySelector<HTMLButtonElement>('[role="switch"]')!.click(),
      );
    const stateOf = () => [field("status")!.value, field("pace")!.value];
    const labels = () =>
      [...container.querySelectorAll('[role="group"] label')].map(
        (label) => label.textContent,
      );

    it("offers its own states and dates", async () => {
      vi.mocked(createItemAction).mockResolvedValue({ fieldErrors: {} });
      await render();
      expect(container.querySelector('[role="switch"]')).toBeNull();
      await press("Game");
      expect(labels()).toEqual(["Finished", "City"]);

      await toggle();
      expect(stateOf()).toEqual(["DOING", "MAIN"]);
      expect(labels()).toEqual(["Joined", "City"]);
      await press("Now and then");
      expect(stateOf()).toEqual(["DOING", "CASUAL"]);
      await type("startedOn", "2023-04-26");

      await press("Left");
      expect(stateOf()).toEqual(["DONE", "CASUAL"]);
      expect(labels()).toEqual(["Joined", "Left", "City"]);
      await type("finishedOn", "2025");
      await type("hours", "358");

      // Coming back keeps the first period.
      await press("Main game");
      await type("startedOn", "2026");
      await submit();
      const data = vi.mocked(createItemAction).mock.lastCall![1];
      expect([data.get("status"), data.get("pace"), data.get("hours")]).toEqual(
        ["DOING", "MAIN", "358"],
      );
      expect(sent(createItemAction)).toEqual([
        { id: "", startedOn: "2026", finishedOn: "", city: "" },
        { id: "", startedOn: "2023-04-26", finishedOn: "2025", city: "" },
      ]);
    });

    it("opens as it was stored and can become an ordinary game", async () => {
      await render({
        id: "abc123def456",
        version: "7",
        values: { ...FILL, ...OWN, type: "GAME", pace: "CASUAL" },
        work: null,
        coverUrl: null,
      });
      expect(labels()).toEqual(["Joined", "Left", "City"]);
      await toggle();
      expect(stateOf()).toEqual(["DONE", ""]);
      expect(labels()).toEqual(["Finished", "City"]);
      expect(container.textContent).toContain("Dropped");
    });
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
      pace: "",
      score: "",
      hours: "",
      ...BLANK_FACTS,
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

  describe("local copy (ADR-0051)", () => {
    const COPY = "unsaved:item:new";
    const SEEN_COPY = "unsaved:item:abc123def456";
    /** The page goes away and opens again. */
    const reopen = async (item?: FormProps["item"]) => {
      await act(async () => window.dispatchEvent(new Event("pagehide")));
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(item);
    };

    it("restores a picked and edited entry after the page is lost", async () => {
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
      await type("creator", "Wong Kar-wai");
      await press("8");
      await type("finishedOn", "2025-10");
      await type("city", "Leeds");
      await reopen();

      expect(container.textContent).toContain("Unsaved entry restored.");
      expect(container.textContent).toContain("Linked to NeoDB");
      await submit();
      const data = vi.mocked(createItemAction).mock.lastCall![1];
      expect(Object.fromEntries(data)).toMatchObject({
        title: "花样年华",
        creator: "Wong Kar-wai",
        score: "8",
        work: "pick",
        workId: WORK.externalId,
        filled: "type,title,originalTitle,originalLanguage,year",
      });
      expect(sent(createItemAction)).toEqual([
        { id: "", startedOn: "", finishedOn: "2025-10", city: "Leeds" },
      ]);
    });

    it("discards a restored entry for good", async () => {
      await render();
      await type("title", "活着");
      await reopen();
      await press("Discard");
      expect(field("title")!.value).toBe("");
      expect(container.textContent).not.toContain("restored");
      expect(localStorage.getItem(COPY)).toBeNull();
    });

    it("keeps nothing of an untouched form", async () => {
      await render();
      await reopen();
      expect(localStorage.getItem(COPY)).toBeNull();
      await type("title", "活着");
      await type("title", "");
      await reopen();
      expect(localStorage.getItem(COPY)).toBeNull();
    });

    it("is gone after a save, and kept when it is not sent", async () => {
      vi.mocked(updateItemAction).mockRejectedValueOnce(
        new TypeError("Failed to fetch"),
      );
      await render(seenTwice);
      await type("title", "Edited");
      await submit();
      await act(async () => window.dispatchEvent(new Event("pagehide")));
      expect(localStorage.getItem(SEEN_COPY)).not.toBeNull();

      // A redirect ends without a state.
      vi.mocked(updateItemAction).mockResolvedValueOnce(
        undefined as unknown as Awaited<ReturnType<typeof updateItemAction>>,
      );
      await submit();
      expect(localStorage.getItem(SEEN_COPY)).toBeNull();
    });

    it("asks when the server is newer", async () => {
      await render(seenTwice);
      await type("title", "Device");
      const newer = {
        ...seenTwice,
        version: "8",
        values: { ...seenTwice.values, title: "Server" },
      };
      await reopen(newer);
      expect(field("title")!.value).toBe("Server");
      const dialog = document.querySelector('[role="dialog"]')!;
      expect(dialog.textContent).toContain("Device");

      await act(async () =>
        [...dialog.querySelectorAll("button")]
          .find((button) => button.textContent === "Use this device’s")!
          .click(),
      );
      expect(field("title")!.value).toBe("Device");
      expect(field("version")!.value).toBe("8");
    });

    it("drops a copy the server already has", async () => {
      await render(seenTwice);
      await type("title", "Edited");
      await press("Add a viewing today");
      await act(async () => window.dispatchEvent(new Event("pagehide")));
      const copy = JSON.parse(localStorage.getItem(SEEN_COPY)!);
      // The save gave the new viewing an id; its answer never arrived.
      const { startedOn, finishedOn, city } = copy.data.rows[0];
      await reopen({
        ...seenTwice,
        version: "8",
        values: {
          ...seenTwice.values,
          title: "Edited",
          experiences: [
            { id: "c", startedOn, finishedOn, city },
            ...seenTwice.values.experiences,
          ],
        },
      });
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      expect(localStorage.getItem(SEEN_COPY)).toBeNull();
    });

    it.each([
      ["a type of another release", { values: { type: "OPERA" } }],
      ["a broken viewing", { rows: [null] }],
    ])("ignores a copy with %s", async (_name, change) => {
      const data = {
        values: { title: "Copy" },
        rows: [],
        work: null,
        workChange: "keep",
        filled: {},
        cover: "keep",
        ...change,
      };
      localStorage.setItem(COPY, JSON.stringify({ version: "", at: 1, data }));
      await render();
      expect(field("title")!.value).toBe("");
    });

    it("asks for a chosen cover file again", async () => {
      vi.stubGlobal("URL", {
        createObjectURL: () => "blob:cover",
        revokeObjectURL: () => {},
      });
      await render();
      await type("title", "活着");
      await chooseCover(new File(["x"], "a.jpg", { type: "image/jpeg" }));
      await reopen();
      expect(container.textContent).toContain("Choose the cover file again.");
    });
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
