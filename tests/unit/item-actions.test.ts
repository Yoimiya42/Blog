import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireOwner, service, setFlash } = vi.hoisted(() => ({
  setFlash: vi.fn(),
  requireOwner: vi.fn(),
  service: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    pickWork: vi.fn(),
    addViewing: vi.fn(),
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/flash", () => ({ setFlash }));
vi.mock("@/features/auth", () => ({ requireOwner }));
vi.mock("@/features/item/server/item.service", () => ({
  getItemService: async () => service,
}));

import {
  addViewingAction,
  createItemAction,
  deleteItemAction,
  pickWorkAction,
  updateItemAction,
} from "@/features/item/server/item.actions";

const NO_ERRORS = { fieldErrors: {} };
const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  data.set("experiences", "[]");
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

beforeEach(() => {
  requireOwner.mockResolvedValue({ user: { role: "OWNER" } });
});

describe("item actions", () => {
  it("stops every write before the service without an owner", async () => {
    requireOwner.mockRejectedValue(new Error("404"));

    await expect(createItemAction(NO_ERRORS, form())).rejects.toThrow("404");
    await expect(
      updateItemAction("id", NO_ERRORS, form({ version: "1" })),
    ).rejects.toThrow("404");
    await expect(deleteItemAction("id")).rejects.toThrow("404");
    await expect(addViewingAction("id", "2026-12-28")).rejects.toThrow("404");
    await expect(pickWorkAction("NEODB", "a", null)).rejects.toThrow("404");
    for (const method of Object.values(service)) {
      expect(method).not.toHaveBeenCalled();
    }
  });

  it("reads the viewings, and never takes an unreadable list for none", async () => {
    service.update.mockResolvedValue({ ok: false, reason: "conflict" });
    const save = (experiences: string) =>
      updateItemAction("id", NO_ERRORS, form({ version: "1", experiences }));

    await save('[{"id":"a","finishedOn":"2025","city":7},null]');
    expect(service.update.mock.lastCall![2].experiences).toEqual([
      { id: "a", startedOn: "", finishedOn: "2025", city: "" },
      { id: "", startedOn: "", finishedOn: "", city: "" },
    ]);

    service.update.mockClear();
    for (const broken of ["", "{}", "[", "null"]) {
      expect((await save(broken)).formError).toMatch(/^Not saved/);
    }
    expect(service.update).not.toHaveBeenCalled();
  });

  it("answers a tap on the list with a message", async () => {
    const answers = {
      added: [true, "Viewing added for today."],
      refused: [false, expect.stringContaining("already there")],
      not_found: [false, "Entry not found"],
    };
    for (const [result, [ok, message]] of Object.entries(answers)) {
      service.addViewing.mockResolvedValue(result);
      expect(await addViewingAction("id", "2026-12-28")).toEqual({
        ok,
        message,
      });
    }
  });

  it("returns to the list after a save", async () => {
    service.create.mockResolvedValue({ ok: true });

    await expect(
      createItemAction(NO_ERRORS, form({ title: "活着" })),
    ).rejects.toThrow("redirect:/admin/life");
    expect(service.create.mock.calls[0][1]).toMatchObject({
      title: "活着",
      score: "",
    });
  });

  it("passes the cover change, and says when the cover failed", async () => {
    service.update.mockResolvedValue({ ok: true, coverFailed: true });
    const save = (fields: Record<string, string>) =>
      updateItemAction("id", NO_ERRORS, form({ version: "1", ...fields }));

    await expect(save({ cover: "upload", coverId: "m1" })).rejects.toThrow(
      "redirect",
    );
    expect(service.update.mock.lastCall![5]).toEqual({
      kind: "upload",
      mediaId: "m1",
    });
    expect(setFlash.mock.lastCall![0]).toContain("The cover failed");

    for (const forged of ["upload", "x", ""]) {
      await expect(save({ cover: forged })).rejects.toThrow("redirect");
      expect(service.update.mock.lastCall![5]).toEqual({ kind: "keep" });
    }
  });

  it("passes a picked work by source and id, and drops forged fields", async () => {
    service.create.mockResolvedValue({
      ok: false,
      reason: "listed",
      itemId: "abc123def456",
    });
    const picked = {
      work: "pick",
      workSource: "NEODB",
      workId: "w1",
      filled: "title,score,year",
      externalUrl: "https://evil.example",
    };

    const state = await createItemAction(NO_ERRORS, form(picked));
    expect(service.create.mock.lastCall![2]).toEqual({
      kind: "pick",
      source: "NEODB",
      id: "w1",
      filled: ["title", "year"],
    });
    expect(state.listedId).toBe("abc123def456");

    await createItemAction(NO_ERRORS, form({ ...picked, workSource: "X" }));
    expect(service.create.mock.lastCall![2]).toEqual({ kind: "keep" });
    await expect(pickWorkAction("X", "w1", null)).rejects.toThrow("unknown");
  });

  it("refuses an edit without a version, and names a stale one", async () => {
    const missing = await updateItemAction("id", NO_ERRORS, form());
    expect(service.update).not.toHaveBeenCalled();

    service.update.mockResolvedValue({ ok: false, reason: "conflict" });
    const stale = await updateItemAction(
      "id",
      NO_ERRORS,
      form({ version: "5" }),
    );
    expect(service.update.mock.calls[0][3]).toEqual(new Date(5));
    expect(stale.formError).toMatch(/^Changed somewhere else/);
    expect(missing).toEqual(stale);
  });
});
