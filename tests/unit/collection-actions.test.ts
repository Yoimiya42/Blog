import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireOwner, service } = vi.hoisted(() => ({
  requireOwner: vi.fn(),
  service: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSongs: vi.fn(),
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/flash", () => ({ setFlash: vi.fn() }));
vi.mock("@/features/auth", () => ({ requireOwner }));
vi.mock("@/features/item/server/collection.service", () => ({
  getCollectionService: async () => service,
}));

import {
  addSongsAction,
  createCollectionAction,
  deleteCollectionAction,
  updateCollectionAction,
} from "@/features/item/server/collection.actions";

const EMPTY = { fieldErrors: {} };
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  requireOwner.mockResolvedValue({ user: { role: "OWNER" } });
});

describe("collection actions", () => {
  it("stops every write before the service without an owner", async () => {
    requireOwner.mockRejectedValue(new Error("404"));
    await expect(createCollectionAction(EMPTY, form({}))).rejects.toThrow();
    await expect(
      updateCollectionAction("id", EMPTY, form({ version: "1" })),
    ).rejects.toThrow("404");
    await expect(deleteCollectionAction("id")).rejects.toThrow("404");
    await expect(addSongsAction(["11111"])).rejects.toThrow("404");
    for (const method of Object.values(service)) {
      expect(method).not.toHaveBeenCalled();
    }
  });

  it("reads the works, and never takes an unreadable list for none", async () => {
    service.update.mockResolvedValue({ ok: false, reason: "conflict" });
    const save = (entries: string) =>
      updateCollectionAction("id", EMPTY, form({ version: "1", entries }));

    expect((await save('[{"itemId":"a","note":7},null]')).formError).toMatch(
      /^Changed somewhere else/,
    );
    expect(service.update.mock.lastCall![2]).toMatchObject({
      ranked: false,
      entries: [
        { itemId: "a", note: "" },
        { itemId: "", note: "" },
      ],
    });

    service.update.mockClear();
    for (const broken of ["", "{}", "[", "null"]) {
      expect((await save(broken)).formError).toMatch(/^Not saved/);
    }
    expect(service.update).not.toHaveBeenCalled();
  });

  it("returns to the list after a save", async () => {
    service.create.mockResolvedValue({ ok: true });
    await expect(
      createCollectionAction(
        EMPTY,
        form({ title: "十佳", ranked: "1", entries: "[]" }),
      ),
    ).rejects.toThrow("redirect:/admin/life/lists");
    expect(service.create.mock.lastCall![1]).toMatchObject({ ranked: true });
  });
});
