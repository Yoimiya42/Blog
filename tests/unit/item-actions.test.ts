import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireOwner, service } = vi.hoisted(() => ({
  requireOwner: vi.fn(),
  service: { create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/flash", () => ({ setFlash: vi.fn() }));
vi.mock("@/features/auth", () => ({ requireOwner }));
vi.mock("@/features/item/server/item.service", () => ({
  getItemService: async () => service,
}));

import {
  createItemAction,
  deleteItemAction,
  updateItemAction,
} from "@/features/item/server/item.actions";

const NO_ERRORS = { fieldErrors: {} };
const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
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
    for (const method of Object.values(service)) {
      expect(method).not.toHaveBeenCalled();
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
