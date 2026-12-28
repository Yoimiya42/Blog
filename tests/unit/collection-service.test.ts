import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { CollectionInput } from "@/features/item/collection-schema";
import { ItemAccessDeniedError } from "@/features/item/schema";
import { createCollectionRepository } from "@/features/item/server/collection.repository";
import {
  createCollectionService,
  type CollectionService,
} from "@/features/item/server/collection.service";

import {
  clearContentTables,
  createMigratedDatabase,
  type TestDatabase,
} from "../helpers/d1";

const OWNER = { user: { role: "OWNER" } };
const VISITOR = { user: { role: "USER" } };
const id = (name: string) => name.padEnd(12, "0");

let database: TestDatabase;
let service: CollectionService;

const input = (patch: Partial<CollectionInput> = {}): CollectionInput => ({
  category: "movies",
  title: "十佳",
  description: "",
  ranked: true,
  entries: [],
  ...patch,
});
const works = (...names: string[]) =>
  names.map((name) => ({ itemId: id(name), note: "" }));
const create = async (patch: Partial<CollectionInput> = {}) => {
  const result = await service.create(OWNER, input(patch));
  if (!result.ok) throw new Error(result.reason);
  return result.collection;
};

beforeAll(async () => {
  database = await createMigratedDatabase();
  service = createCollectionService({
    collections: createCollectionRepository(database.db),
    isOwner: (actor) => actor?.user.role === "OWNER",
  });
}, 30_000);

afterAll(async () => {
  await database.dispose();
});

beforeEach(async () => {
  await clearContentTables(database.db);
  await database.db.batch(
    [
      ["a", "FILM"],
      ["b", "ANIME"],
      ["c", "SERIES"],
      ["book", "BOOK"],
    ].map(([name, type]) =>
      database.db
        .prepare(
          "INSERT INTO item (id, type, title, status) VALUES (?, ?, ?, 'DONE')",
        )
        .bind(id(name), type, name),
    ),
  );
});

describe("collection service (FR-ADMIN-34)", () => {
  it("lets only the owner in", async () => {
    const calls = [
      service.list(VISITOR),
      service.get(null, "x"),
      service.listWorks(VISITOR),
      service.create(VISITOR, input()),
      service.update(undefined, "x", input(), new Date()),
      service.remove(VISITOR, "x"),
    ];
    for (const call of calls) {
      await expect(call).rejects.toThrow(ItemAccessDeniedError);
    }
  });

  it("stores the order and the notes, and rewrites both", async () => {
    const created = await create({
      title: "  十佳\n影片 ",
      entries: [{ itemId: id("c"), note: " 第一 " }, ...works("a", "b")],
    });
    expect(created).toMatchObject({
      title: "十佳 影片",
      ranked: true,
      entries: [{ itemId: id("c"), note: "第一" }, ...works("a", "b")],
    });

    const result = await service.update(
      OWNER,
      created.id,
      input({ ranked: false, entries: works("b", "c") }),
      created.updatedAt,
    );
    expect(result).toMatchObject({ ok: true });
    const stored = await service.get(OWNER, created.id);
    expect(stored).toMatchObject({ ranked: false, entries: works("b", "c") });
    expect(stored!.updatedAt > created.updatedAt).toBe(true);
  });

  it("takes each work once, and only live ones of its category", async () => {
    await database.db
      .prepare("UPDATE item SET deleted_at = 1 WHERE id = ?")
      .bind(id("b"))
      .run();
    const created = await create({
      entries: works("a", "b", "a", "book", "missing", "c"),
    });
    expect(created.entries).toEqual(works("a", "c"));
  });

  it("leaves out an entry deleted later, and counts what is left", async () => {
    const created = await create({ entries: works("a", "b") });
    await create({ title: "空" });
    await database.db
      .prepare("UPDATE item SET deleted_at = 1 WHERE id = ?")
      .bind(id("a"))
      .run();

    expect((await service.get(OWNER, created.id))!.entries).toEqual(works("b"));
    const list = await service.list(OWNER);
    expect(list.map(({ title, size }) => [title, size]).toSorted()).toEqual([
      ["十佳", 1],
      ["空", 0],
    ]);
  });

  it("refuses a stale edit without changing anything", async () => {
    const created = await create({ entries: works("a") });
    const stale = new Date(created.updatedAt.getTime() - 1);

    expect(
      await service.update(
        OWNER,
        created.id,
        input({ title: "新", entries: works("b") }),
        stale,
      ),
    ).toEqual({ ok: false, reason: "conflict" });
    expect(await service.get(OWNER, created.id)).toEqual(created);
    expect(await service.update(OWNER, id("none"), input(), stale)).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it.each([
    ["a blank title", { title: " " }, "title"],
    ["a long title", { title: "长".repeat(101) }, "title"],
    ["a long description", { description: "a".repeat(301) }, "description"],
    ["an unknown category", { category: "places" }, "category"],
    ["a category by prototype", { category: "toString" }, "category"],
    [
      "a long note",
      { entries: [...works("a"), { itemId: id("b"), note: "a".repeat(201) }] },
      "entries.1.note",
    ],
    [
      "too many works",
      { entries: works(...Array.from({ length: 101 }, (_, n) => `n${n}x`)) },
      "entries",
    ],
  ])("refuses %s", async (_name, patch, field) => {
    const result = await service.create(OWNER, input(patch));
    expect(result).toMatchObject({ ok: false, reason: "invalid" });
    expect(!result.ok && "fieldErrors" in result && result.fieldErrors).toEqual(
      { [field]: expect.any(String) },
    );
    expect(await service.list(OWNER)).toEqual([]);
  });

  it("deletes a collection and keeps its works", async () => {
    const created = await create({ entries: works("a") });
    expect(await service.remove(OWNER, created.id)).toBe(true);
    expect(await service.remove(OWNER, created.id)).toBe(false);
    expect(await service.get(OWNER, created.id)).toBeNull();
    expect((await service.listWorks(OWNER)).map(({ title }) => title)).toEqual([
      "a",
      "b",
      "book",
      "c",
    ]);
  });
});
