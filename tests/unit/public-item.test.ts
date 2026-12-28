import { renderToStaticMarkup } from "react-dom/server";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  usePathname: () => "/life/movies/abc123def456",
}));

import { ItemCard, ItemGrid, type PublicItem } from "@/features/item";
import { createItemRepository } from "@/features/item/server/item.repository";
import {
  createPublicItemService,
  type PublicItemService,
} from "@/features/item/server/public-item.service";

import {
  clearContentTables,
  createMigratedDatabase,
  type TestDatabase,
} from "../helpers/d1";

const COVER = {
  url: "/media/a",
  srcSet: "/media/a 1x",
  width: 200,
  height: 300,
};

let database: TestDatabase;
let service: PublicItemService;

const id = (name: string) => name.padEnd(12, "0");

/** Inserts an entry; `finished` holds one date per viewing. */
async function insert(
  name: string,
  columns: Record<string, string | number | null> = {},
  finished: (string | null)[] = [],
) {
  const row = {
    id: id(name),
    type: "FILM",
    title: name,
    status: "DONE",
    ...columns,
  };
  const names = Object.keys(row);
  await database.db.batch([
    database.db
      .prepare(
        `INSERT INTO item (${names.join(", ")})
         VALUES (${names.map(() => "?").join(", ")})`,
      )
      .bind(...Object.values(row)),
    ...finished.map((date, index) =>
      database.db
        .prepare(
          "INSERT INTO item_experience (id, item_id, finished_on) VALUES (?, ?, ?)",
        )
        .bind(`${name}-${index}`, id(name), date),
    ),
  ]);
}

beforeAll(async () => {
  database = await createMigratedDatabase();
  service = createPublicItemService({
    items: createItemRepository(database.db),
    // "gone" stands for a deleted image.
    resolveCovers: async (ids) =>
      Object.fromEntries(
        ids.filter((cover) => cover !== "gone").map((cover) => [cover, COVER]),
      ),
  });
}, 30_000);

afterAll(async () => {
  await database.dispose();
});

beforeEach(async () => {
  await clearContentTables(database.db);
});

describe("public life list", () => {
  it("lists the last finished first and unfinished entries last", async () => {
    await insert("year", {}, ["2025"]);
    await insert("day", {}, ["2025-10-03"]);
    await insert("month", {}, ["2025-10"]);
    await insert("twice", {}, ["2020", "2026-01"]);
    await insert("old", { created_at: 1 });
    await insert("new", { created_at: 2 }, [null]);
    await insert("deleted", { deleted_at: 1 }, ["2026-02"]);

    const list = await service.listPage("movies", 1);
    expect(list!.items.map((item) => item.title)).toEqual([
      "twice",
      "day",
      "month",
      "year",
      "new",
      "old",
    ]);
  });

  it("answers only for pages and entries of the category", async () => {
    await insert("film");
    await insert("deleted", { deleted_at: 1 });

    expect(await service.get("movies", id("film"))).not.toBeNull();
    expect(await service.get("movies", id("deleted"))).toBeNull();
    expect(await service.get("movies", "nothing")).toBeNull();
    for (const page of [0, 2, Number.NaN]) {
      expect(await service.listPage("movies", page)).toBeNull();
    }
  });

  it("gives visitors no admin fields, and no repeated title", async () => {
    await insert("same", {
      original_title: "same",
      original_language: "en",
      source: "NEODB",
      external_id: "a",
      external_url: "https://neodb.social/movie/a",
    });

    expect(await service.get("movies", id("same"))).toEqual({
      id: id("same"),
      title: "same",
      original: null,
      creator: null,
      year: null,
      status: "DONE",
      score: null,
      recommendation: "",
      timesSeen: 0,
      viewings: [],
      cover: null,
      source: { name: "NeoDB", url: "https://neodb.social/movie/a" },
    });
  });

  it("resolves a cover and drops a deleted one", async () => {
    for (const cover of ["live", "gone"]) {
      await database.db
        .prepare(
          `INSERT INTO media (id, storage_key, mime_type, width, height, size_bytes)
           VALUES (?1, ?1, 'image/jpeg', 200, 300, 1)`,
        )
        .bind(cover)
        .run();
      await insert(cover, { cover_id: cover });
    }

    expect((await service.get("movies", id("live")))!.cover).toEqual(COVER);
    expect((await service.get("movies", id("gone")))!.cover).toBeNull();
  });
});

describe("life list markup", () => {
  const bare: PublicItem = {
    id: "abc123def456",
    title: "活着",
    original: null,
    creator: null,
    year: null,
    status: "DONE",
    score: null,
    recommendation: "",
    timesSeen: 1,
    viewings: [],
    cover: null,
    source: null,
  };
  const card = (item: PublicItem) =>
    renderToStaticMarkup(ItemCard({ category: "movies", item, over: false }));
  const grid = (item: PublicItem) =>
    renderToStaticMarkup(
      ItemGrid({
        category: "movies",
        list: { items: [item], page: 1, totalPages: 1 },
      }),
    );

  it("leaves out empty values", () => {
    for (const html of [card(bare), grid(bare)]) {
      expect(html).toContain("活着");
      expect(html).not.toMatch(/null|undefined|评分|看|弃/);
    }
  });

  it("marks a work that is not finished, and rates it", () => {
    const item: PublicItem = { ...bare, status: "DROPPED", score: 3 };

    for (const html of [card(item), grid(item)]) {
      expect(html).toContain("弃了");
      expect(html).toMatch(/评分<\/span>3/);
    }
  });

  it("says how often and when, and leaves out what is unknown", () => {
    const text = (item: Partial<PublicItem>) =>
      card({ ...bare, ...item }).replace(/<[^>]+>/g, "|");
    const one = (startedOn: string | null, finishedOn: string | null) => ({
      startedOn,
      finishedOn,
      city: null,
    });

    expect(card(bare)).not.toContain("life-card__viewings");
    const seen = text({
      timesSeen: 4,
      viewings: [
        { ...one(null, "2026-12-28"), city: "上海" },
        one("2024-10", "2025"),
        { ...one(null, null), city: "伦敦" },
      ],
    });
    expect(seen).toMatch(/看过 4 次/);
    expect(seen).toMatch(/2026年12月28日\|+ · 上海/);
    expect(seen).toMatch(/2024年10月\|+至\|+2025年\|/);
    expect(seen).toMatch(/\|伦敦\|/);

    const again = { status: "DOING", timesSeen: 1 } as const;
    expect(text({ ...again, viewings: [one("2026-12", null)] })).toMatch(
      /看过 1 次.*2026年12月\|+开始/,
    );
    expect(card({ ...bare, viewings: [one(null, "2025-10")] })).toContain(
      '<time dateTime="2025-10">2025年10月</time>',
    );
  });

  it("gives the page every viewing without its id", async () => {
    await insert("often", {}, ["2025", null, "2025-10"]);

    expect(await service.get("movies", id("often"))).toMatchObject({
      timesSeen: 3,
      viewings: [
        { startedOn: null, finishedOn: "2025-10", city: null },
        { startedOn: null, finishedOn: "2025", city: null },
      ],
    });
  });

  it("names the source on the card and links to its page", () => {
    const source = { name: "NeoDB", url: "https://neodb.social/movie/abc" };

    expect(card({ ...bare, source })).toMatch(
      /<a href="https:\/\/neodb\.social\/movie\/abc" rel="noopener[^>]*>资料来自 NeoDB/,
    );
    expect(card(bare)).not.toContain("资料来自");
  });

  it("opens in the HTML, before any script", () => {
    expect(card(bare)).toMatch(/^<dialog[^>]* open=""/);
  });

  it("keeps one frame for an entry with and without a cover", () => {
    expect(grid({ ...bare, cover: COVER })).toContain(
      'class="life-cover"><img',
    );
    expect(grid(bare)).toContain('class="life-cover"><span');
  });
});
