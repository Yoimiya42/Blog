import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { isInOrder, parsePartialDate } from "@/features/item/partial-date";
import {
  ItemAccessDeniedError,
  toItemInput,
  type Item,
  type ItemInput,
} from "@/features/item/schema";
import {
  createItemRepository,
  type ItemRepository,
} from "@/features/item/server/item.repository";
import {
  createItemService,
  newItemId,
  type ItemService,
} from "@/features/item/server/item.service";

import {
  clearContentTables,
  createMigratedDatabase,
  type TestDatabase,
} from "../helpers/d1";

const OWNER = { user: { role: "OWNER" } };
const VISITOR = { user: { role: "USER" } };
const START = new Date("2026-12-28T08:00:00.000Z");

let database: TestDatabase;
let items: ItemRepository;
let service: ItemService;
let clock: number;

const input = (patch: Partial<ItemInput> = {}): ItemInput => ({
  type: "FILM",
  title: "霸王别姬",
  originalTitle: "",
  originalLanguage: "",
  creator: "",
  year: "",
  status: "DONE",
  score: "",
  recommendation: "",
  tags: "",
  startedOn: "",
  finishedOn: "",
  city: "",
  ...patch,
});

async function create(patch: Partial<ItemInput> = {}): Promise<Item> {
  const result = await service.create(OWNER, input(patch));
  if (!result.ok) throw new Error(JSON.stringify(result));

  return result.item;
}

const errorsOf = async (patch: Partial<ItemInput>) => {
  const result = await service.create(OWNER, input(patch));
  return !result.ok && result.reason === "invalid" ? result.fieldErrors : {};
};

beforeAll(async () => {
  database = await createMigratedDatabase();
  items = createItemRepository(database.db);
}, 30_000);

afterAll(async () => {
  await database.dispose();
});

beforeEach(async () => {
  await clearContentTables(database.db);
  clock = START.getTime();
  service = createItemService({
    items,
    isOwner: (actor) => actor?.user.role === "OWNER",
    // Each call is one second later than the one before.
    now: () => new Date((clock += 1000)),
  });
});

describe("partial dates (ADR-0048)", () => {
  it.each([
    ["2025", "2025"],
    ["2025-10", "2025-10"],
    ["2025-10-03", "2025-10-03"],
    [" 2025/1/3 ", "2025-01-03"],
    ["2025.10", "2025-10"],
    ["202510", "2025-10"],
    ["20251003", "2025-10-03"],
    ["2024-02-29", "2024-02-29"],
  ])("reads %s as %s", (raw, date) => {
    expect(parsePartialDate(raw)).toBe(date);
  });

  it.each([
    "2025-13",
    "2025-00",
    "2025-02-29",
    "2025-04-31",
    "2025-10-00",
    "20251301",
    "0025",
    "25",
    "2025-",
    "yesterday",
  ])("refuses %s", (raw) => {
    expect(parsePartialDate(raw)).toBeNull();
  });

  it("compares at the shorter precision", () => {
    expect(isInOrder("2025-10", "2025")).toBe(true);
    expect(isInOrder("2025-10", "2025-09-30")).toBe(false);
  });
});

describe("item service", () => {
  it("makes ids that fit the public address", () => {
    const ids = Array.from({ length: 200 }, newItemId);

    expect(ids.every((id) => /^[a-z0-9]{12}$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(200);
  });

  it("stores every field and gives the form the same text back", async () => {
    const typed = input({
      type: "ANIME",
      title: "千与千寻",
      originalTitle: "千と千尋の神隠し",
      originalLanguage: "ja",
      creator: "宫崎骏",
      year: "2001",
      score: "10",
      recommendation: "Watch it\ntwice.",
      tags: "ghibli, 童年",
      finishedOn: "2025-10",
      city: "London",
    });
    const item = await create(typed);

    expect(item).toMatchObject({
      year: 2001,
      score: 10,
      tags: ["ghibli", "童年"],
    });
    expect(toItemInput((await service.get(OWNER, item.id))!)).toEqual(typed);
  });

  it("needs only a title, a type, and a status", async () => {
    expect(await create()).toMatchObject({
      originalTitle: null,
      creator: null,
      year: null,
      score: null,
      recommendation: "",
      tags: [],
      experience: null,
    });
  });

  it.each<[Partial<ItemInput>, keyof ItemInput]>([
    [{ title: "  " }, "title"],
    [{ title: "x".repeat(201) }, "title"],
    [{ type: "BOOK" }, "type"],
    [{ type: "toString" }, "type"],
    [{ status: "PAUSED" }, "status"],
    [{ score: "0" }, "score"],
    [{ score: "11" }, "score"],
    [{ score: "7.5" }, "score"],
    [{ year: "204" }, "year"],
    [{ year: "2040" }, "year"],
    [{ originalTitle: "Ran" }, "originalLanguage"],
    [{ recommendation: "x".repeat(501) }, "recommendation"],
    [{ tags: "!!!" }, "tags"],
    [{ finishedOn: "2025-02-30" }, "finishedOn"],
    [{ startedOn: "2025-13" }, "startedOn"],
    [{ startedOn: "2025-10", finishedOn: "2025-09" }, "finishedOn"],
    [{ city: "x".repeat(81) }, "city"],
  ])("refuses %o", async (patch, field) => {
    expect(Object.keys(await errorsOf(patch))).toEqual([field]);
    expect(await items.count("")).toBe(0);
  });

  it("requires the owner for every call", async () => {
    const { id, updatedAt } = await create();

    for (const actor of [VISITOR, null, undefined]) {
      for (const call of [
        () => service.listForOwner(actor, 1),
        () => service.get(actor, id),
        () => service.listTags(actor),
        () => service.create(actor, input()),
        () => service.update(actor, id, input(), updatedAt),
        () => service.remove(actor, id),
      ]) {
        await expect(call()).rejects.toThrow(ItemAccessDeniedError);
      }
    }
    expect(await items.count("")).toBe(1);
  });

  it("changes one viewing in place, and clears it", async () => {
    const item = await create({ finishedOn: "2025", city: "Leeds" });
    const changed = await service.update(
      OWNER,
      item.id,
      input({ finishedOn: "2025-10-03", tags: "b, a" }),
      item.updatedAt,
    );
    if (!changed.ok) throw new Error("not updated");
    expect(changed.item).toMatchObject({
      tags: ["b", "a"],
      experience: {
        id: item.experience!.id,
        finishedOn: "2025-10-03",
        city: null,
      },
    });

    const cleared = await service.update(
      OWNER,
      item.id,
      input(),
      changed.item.updatedAt,
    );
    expect(cleared).toMatchObject({
      ok: true,
      item: { tags: [], experience: null },
    });
  });

  it("refuses a stale edit and writes nothing", async () => {
    const item = await create({ tags: "first", finishedOn: "2024" });
    await service.update(
      OWNER,
      item.id,
      input({ title: "Newer", tags: "newer", finishedOn: "2025" }),
      item.updatedAt,
    );
    const before = await service.get(OWNER, item.id);

    for (const patch of [
      { title: "Stale", tags: "stale", finishedOn: "2020" },
      { title: "Stale" },
    ]) {
      expect(
        await service.update(OWNER, item.id, input(patch), item.updatedAt),
      ).toEqual({ ok: false, reason: "conflict" });
    }
    expect(await service.get(OWNER, item.id)).toEqual(before);
  });

  it("deletes once, and hides the entry and its tags", async () => {
    const item = await create({ tags: "gone" });
    await create({ title: "Kept", tags: "kept" });

    expect(await service.remove(OWNER, item.id)).toBe(true);
    expect(await service.remove(OWNER, item.id)).toBe(false);
    expect(await service.get(OWNER, item.id)).toBeNull();
    expect(await service.listTags(OWNER)).toEqual(["kept"]);
    expect(
      await service.update(OWNER, item.id, input(), item.updatedAt),
    ).toEqual({ ok: false, reason: "not_found" });
  });

  it("lists the newest change first and finds by either title", async () => {
    const first = await create({
      title: "乱",
      originalTitle: "Ran 100%",
      originalLanguage: "en",
    });
    await create({ title: "活着" });
    await service.update(OWNER, first.id, toItemInput(first), first.updatedAt);

    const titles = async (query: string) =>
      (await service.listForOwner(OWNER, 1, query))!.items.map(
        (item) => item.title,
      );
    expect(await titles("")).toEqual(["乱", "活着"]);
    expect(await titles(" 活 ")).toEqual(["活着"]);
    expect(await titles("rAN 100%")).toEqual(["乱"]);
    expect(await titles("%")).toEqual(["乱"]);
    expect(await titles("很长的标题".repeat(20))).toEqual([]);
    expect(await service.listForOwner(OWNER, Number.NaN)).toBeNull();
  });

  it("falls back to the last page when a delete empties the open one", async () => {
    let last!: Item;
    for (let count = 0; count < 51; count++) last = await create();
    // The first entry created is the oldest, alone on page 2.
    const second = await service.listForOwner(OWNER, 2);
    expect(second!.items).toHaveLength(1);
    expect(second!.items[0].id).not.toBe(last.id);

    await service.remove(OWNER, second!.items[0].id);
    expect(await service.listForOwner(OWNER, 2)).toMatchObject({
      page: 1,
      totalPages: 1,
      total: 50,
    });
  });
});
