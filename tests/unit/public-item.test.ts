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

// A card shows only at its own address.
const { address } = vi.hoisted(() => ({
  address: { category: "movies" },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  usePathname: () => `/life/${address.category}/abc123def456`,
}));

import {
  CollectionPage,
  ItemCard,
  ItemGrid,
  LifeHome,
  YearPage,
  type PublicItem,
  type PublicItemPage,
} from "@/features/item";
import { loveWeight } from "@/features/item/components/public/games/love";
import { stockOf } from "@/features/item/components/public/tickets/stock";
import {
  DEFAULT_LIST_QUERY,
  listPath,
  parseListQuery,
  toListParams,
  type ItemListQuery,
} from "@/features/item/list-query";
import { BLANK_FACTS } from "@/features/item/schema";
import { createCollectionRepository } from "@/features/item/server/collection.repository";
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
    collections: createCollectionRepository(database.db),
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

    const list = await service.listPage("movies");
    expect(list!.items.map((item) => item.title)).toEqual([
      "twice",
      "day",
      "month",
      "year",
      "new",
      "old",
    ]);
  });

  it("keeps the categories apart and counts each, also an empty one", async () => {
    await insert("film");
    const alone = await service.listPage("movies");
    expect(alone!.sizes).toEqual([
      { category: "movies", size: 1 },
      { category: "books", size: 0 },
      { category: "games", size: 0 },
      { category: "music", size: 0 },
    ]);

    await insert("novel", { type: "BOOK" });
    await insert("gone", { type: "BOOK", deleted_at: 1 });
    const books = await service.listPage("books");
    expect(books!.items.map((item) => item.title)).toEqual(["novel"]);
    expect(books!.sizes.map(({ size }) => size)).toEqual([1, 1, 0, 0]);
    expect(await service.get("movies", id("novel"))).toBeNull();
    expect(await service.get("books", id("novel"))).not.toBeNull();
  });

  it("answers only for pages and entries of the category", async () => {
    await insert("film");
    await insert("deleted", { deleted_at: 1 });

    expect(await service.get("movies", id("film"))).not.toBeNull();
    expect(await service.get("movies", id("deleted"))).toBeNull();
    expect(await service.get("movies", "nothing")).toBeNull();
    for (const page of [0, 2, Number.NaN]) {
      expect(
        await service.listPage("movies", { ...DEFAULT_LIST_QUERY, page }),
      ).toBeNull();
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
      pace: null,
      score: null,
      hours: null,
      facts: BLANK_FACTS,
      tags: [],
      type: "FILM",
      category: "movies",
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

const listOf = (
  items: PublicItem[],
  patch: Partial<PublicItemPage> = {},
): PublicItemPage => ({
  items,
  query: DEFAULT_LIST_QUERY,
  total: items.length,
  totalPages: 1,
  sizes: [
    { category: "movies", size: 1 },
    { category: "books", size: 0 },
  ],
  collections: [],
  filterValues: {
    types: ["FILM"],
    statuses: ["DONE"],
    years: [],
    lacksYear: true,
    tags: [],
  },
  ...patch,
});

describe("life list home (FR-LIFE-18)", () => {
  it("shows what goes on now, then what ended last, of every category", async () => {
    const begin = async (name: string, type: string, startedOn: string) => {
      await insert(name, { type, status: "DOING" });
      await database.db
        .prepare(
          "INSERT INTO item_experience (id, item_id, started_on) VALUES (?, ?, ?)",
        )
        .bind(name, id(name), startedOn)
        .run();
    };
    await begin("novel", "BOOK", "2026-11");
    await begin("game", "GAME", "2026-12-01");
    await insert("undated", { type: "SONG" });
    await insert("film", {}, ["2025"]);
    await insert("read", { type: "BOOK" }, ["2026-02"]);
    await insert("wish", { status: "WISHLIST" });
    await insert("dropped", { status: "DROPPED" }, ["2026-12"]);

    const home = await service.getHome();
    const titles = (list: PublicItem[]) => list.map(({ title }) => title);
    expect(titles(home.current)).toEqual(["game", "novel"]);
    expect(titles(home.finished)).toEqual(["read", "film"]);
    expect(home.sizes).toEqual([
      { category: "movies", size: 3 },
      { category: "books", size: 2 },
      { category: "games", size: 1 },
      { category: "music", size: 1 },
    ]);

    const html = renderToStaticMarkup(LifeHome({ home }));
    expect(html).toContain(`href="/life/games/${id("game")}"`);
    expect(html).toContain('href="/life/music"');
    expect(html).toMatch(/href="\/life\/years\/2026"[^>]*><svg.*?2026 年/);
    expect(html.indexOf("此刻")).toBeLessThan(html.indexOf("刚放回架上的"));
  });

  it("counts repeats in their own year and dropped works in none", async () => {
    await insert("twice", { score: 9 }, ["2024", "2026-05"]);
    await insert("book", { type: "BOOK", score: 8 }, ["2026-02-03"]);
    await insert("undated", { score: 8 }, [null]);
    await insert("dropped", { status: "DROPPED", score: 1 }, ["2026"]);
    await insert("left", { type: "GAME", pace: "MAIN", score: 10 }, ["2025"]);
    await insert("gone", { deleted_at: 1, score: 1 }, ["2026"]);

    const { numbers } = await service.getHome();
    expect(numbers.years).toEqual([
      {
        year: 2026,
        total: 2,
        sizes: [
          { category: "movies", size: 1 },
          { category: "books", size: 1 },
        ],
      },
      { year: 2024, total: 1, sizes: [{ category: "movies", size: 1 }] },
    ]);
    // 9, 8, 8, and 10: leaving a game keeps its score.
    expect(numbers.average).toBe(8.8);
    expect(numbers.scores).toHaveLength(10);
    expect(numbers.scores.slice(0, 3)).toEqual([
      { score: 10, total: 1 },
      { score: 9, total: 1 },
      { score: 8, total: 2 },
    ]);

    const html = renderToStaticMarkup(
      LifeHome({ home: await service.getHome() }),
    );
    expect(html).toContain("影视 1 · 书籍 1");
    expect(html).toContain("平均 8.8");
  });

  it("keeps casual games and early starts from taking a place", async () => {
    await insert("novel", { type: "BOOK", status: "DOING" });
    await database.db
      .prepare(
        "INSERT INTO item_experience (id, item_id, started_on) VALUES (?, ?, ?)",
      )
      .bind("novel", id("novel"), "2026-11")
      .run();
    for (const letter of "abcdefghijkl") {
      await insert(`casual${letter}`, {
        type: "GAME",
        status: "DOING",
        pace: "CASUAL",
      });
      await insert(`film${letter}`, { status: "DOING" });
    }

    const { current } = await service.getHome();
    expect(current).toHaveLength(10);
    expect(current[0].title).toBe("novel");
    expect(current.every(({ pace }) => pace !== "CASUAL")).toBe(true);
  });

  it("loads no cover before it is seen, as every page prefetches it", async () => {
    await insert("film", { status: "DOING" });
    await insert("seen", {}, ["2026-05-03"]);
    const home = await service.getHome();
    const covered = (items: PublicItem[]) =>
      items.map((item) => ({ ...item, cover: COVER }));

    const html = renderToStaticMarkup(
      LifeHome({
        home: {
          ...home,
          current: covered(home.current),
          finished: covered(home.finished),
        },
      }),
    );
    expect(html.match(/loading="lazy"/g)).toHaveLength(2);
    expect(html).not.toContain('loading="eager"');
  });

  it("shows a song without a cover by its title", async () => {
    await insert("song", { type: "SONG", status: "DOING" });
    await insert("heard", { type: "SONG" }, ["2026-05-03"]);

    const named = (title: string) =>
      new RegExp(`life-cover__placeholder">${title}<`);
    const home = LifeHome({ home: await service.getHome() });
    expect(renderToStaticMarkup(home)).toMatch(named("song"));
    const year = YearPage({ year: (await service.getYear(2026))! });
    expect(renderToStaticMarkup(year)).toMatch(named("heard"));
  });

  it("puts every finish of a year on its day", async () => {
    await insert("twice", { score: 9 }, ["2025-03-01", "2026-05-03"]);
    await insert("vague", { type: "BOOK" }, ["2026-05"]);
    await insert("vaguer", {}, ["2026"]);
    await insert("dropped", { status: "DROPPED" }, ["2026-01-01"]);
    await insert("early", {}, ["2023-07-08"]);

    const year = (await service.getYear(2026))!;
    expect(
      year.entries.map(({ item, finishedOn }) => [item.title, finishedOn]),
    ).toEqual([
      ["vaguer", "2026"],
      ["vague", "2026-05"],
      ["twice", "2026-05-03"],
    ]);
    expect([year.previous, year.next]).toEqual([2025, null]);
    expect(await service.getYear(2025)).toMatchObject({
      previous: 2023,
      next: 2026,
    });
    expect(await service.getYear(2024)).toBeNull();

    const html = renderToStaticMarkup(YearPage({ year }));
    expect(html).toContain("2026-05-03，看过《twice》，9 分");
    expect(html).toContain("只记得是这一年");
    expect(html).toContain('href="/life/years/2025"');
    // February has 28 days in 2026, and every month its own.
    expect(html.match(/<li>/g)!.length).toBe(365 + year.sizes.length);
  });

  it("leaves out what is empty, but no category", async () => {
    const empty = renderToStaticMarkup(
      LifeHome({ home: await service.getHome() }),
    );
    expect(empty).toContain("还没有内容。");
    expect(empty).not.toMatch(/此刻|架上|每年|评分|years/);
  });
});

describe("public collections (FR-LIFE-13)", () => {
  const collections = () => createCollectionRepository(database.db);
  const make = (
    name: string,
    entries: string[],
    category: "movies" | "books" = "movies",
    ranked = true,
  ) =>
    collections().insert(
      id(name),
      { category, title: name, description: "", ranked },
      entries.map((entry) => ({ itemId: id(entry), note: `on ${entry}` })),
      new Date(Date.now()),
    );
  const render = async (name: string) =>
    renderToStaticMarkup(
      CollectionPage({ collection: (await service.getCollection(id(name)))! }),
    );

  beforeEach(async () => {
    for (const name of ["one", "two", "three"]) await insert(name);
    await insert("novel", { type: "BOOK" });
  });

  it("shows every work in the owner's order with its note", async () => {
    await make("best", ["three", "one", "two"]);
    const collection = await service.getCollection(id("best"));
    expect(
      collection!.works.map(({ item, note }) => [item.title, note]),
    ).toEqual([
      ["three", "on three"],
      ["one", "on one"],
      ["two", "on two"],
    ]);

    const html = await render("best");
    expect(html).toMatch(/第<\/span>1<span[^>]*>名/);
    expect(html).toContain(`href="/life/movies/${id("three")}"`);
    expect(html).toContain("片单 · 3 部");
  });

  it("hangs films as a poster, and leads to the other collections", async () => {
    await insert("dubbed", { original_title: "Original", creator: "Someone" });
    await make("abroad", ["dubbed"]);
    expect(await render("abroad")).toMatch(/Original<.*Someone</);

    await make("best", ["three", "one", "two"]);
    await make("rewatch", ["one"], "movies", false);
    await make("shelf", ["novel"], "books");

    const html = await render("best");
    expect(html).toContain('class="poster"');
    expect(html).toContain(
      `aria-current="page" href="/life/lists/${id("best")}"`,
    );
    expect(html).toContain(`href="/life/lists/${id("rewatch")}"`);
    expect(html).not.toContain(`href="/life/lists/${id("shelf")}"`);
    expect(html).toContain("on three");

    const even = await render("rewatch");
    expect(even).not.toMatch(/data-ranked|名<\/span>/);
    expect(await render("shelf")).not.toContain("poster");
  });

  it("numbers only a ranked collection", async () => {
    await make("shelf", ["novel"], "books", false);
    const html = await render("shelf");
    expect(html).not.toContain("名</span>");
    expect(html).toContain("书单 · 1 本");
    expect(html).toContain('href="/life/books"');
  });

  it("hides a deleted, an empty, and an emptied collection", async () => {
    await make("full", ["one"]);
    await make("empty", []);
    await make("emptied", ["two"]);
    await make("deleted", ["three"]);
    await make("shelf", ["novel"], "books");
    await collections().softDelete(id("deleted"), new Date());
    await database.db
      .prepare("UPDATE item SET deleted_at = 1 WHERE id = ?")
      .bind(id("two"))
      .run();

    for (const name of ["empty", "emptied", "deleted", "none"]) {
      expect(await service.getCollection(id(name)), name).toBeNull();
    }
    const list = await service.listPage("movies");
    expect(list!.collections).toEqual([{ id: id("full"), title: "full" }]);
    const html = renderToStaticMarkup(
      ItemGrid({ category: "movies", list: list! }),
    );
    expect(html).toContain(`href="/life/lists/${id("full")}"`);
  });
});

describe("list address (FR-LIFE-06)", () => {
  it("reads a choice and writes the same address", () => {
    const params = {
      type: "film",
      status: "doing",
      year: "2001",
      tag: "C & A 童年",
      sort: "score",
      page: "2",
    };
    const query = parseListQuery(params)!;

    expect(query).toEqual({
      type: "FILM",
      status: "DOING",
      year: 2001,
      tag: "C & A 童年",
      sort: "score",
      page: 2,
    });
    expect(toListParams(query)).toEqual(params);
    const search = new URL(listPath("movies", params), "https://a.test");
    expect(Object.fromEntries(search.searchParams)).toEqual(params);
  });

  it("leaves defaults out, and takes a blank for absent", () => {
    const blank = { status: "", year: "", tag: "", sort: "", page: "" };

    for (const params of [{}, blank, { sort: "finished", other: "x" }]) {
      expect(parseListQuery(params)).toEqual(DEFAULT_LIST_QUERY);
    }
    expect(listPath("movies", toListParams(DEFAULT_LIST_QUERY))).toBe(
      "/life/movies",
    );
  });

  it.each<Record<string, string | string[]>>([
    { status: "DONE" },
    { status: "paused" },
    { status: ["done", "doing"] },
    { year: "99" },
    { year: "2001x" },
    { tag: ["a", "b"] },
    { tag: "x".repeat(101) },
    { sort: "title" },
    { page: "0" },
  ])("refuses %o", (params) => {
    expect(parseListQuery(params)).toBeNull();
  });
});

describe("filters and order (FR-LIFE-06)", () => {
  const titles = async (query: Partial<ItemListQuery>) =>
    (await service.listPage("movies", {
      ...DEFAULT_LIST_QUERY,
      ...query,
    }))!.items.map((item) => item.title);

  beforeEach(async () => {
    await insert("a", { score: 7, year: 2001, created_at: 1 }, ["2025"]);
    await insert("b", { score: 9, year: 1999, created_at: 2 }, ["2024"]);
    await insert("c", { score: 9, status: "DROPPED", created_at: 3 }, ["2026"]);
    await insert("d", { year: 2001, status: "WISHLIST", created_at: 4 });
    await insert("gone", { score: 10, year: 1950, deleted_at: 1 }, ["2026"]);
    await database.db.batch(
      [
        ["a", "TAG", "童年"],
        ["b", "TAG", "童年"],
        ["b", "TAG", "Noir"],
        ["c", "GENRE", "剧情"],
        ["gone", "TAG", "Deleted"],
      ].map(([name, facet, value], position) =>
        database.db
          .prepare("INSERT INTO item_facet VALUES (?, ?, ?, ?)")
          .bind(id(name), facet, value, position),
      ),
    );
  });

  it("cuts the games into pages by love, not by date", async () => {
    const game = (name: string, columns: Record<string, string | number>) =>
      insert(name, { type: "GAME", ...columns }, ["2020-01-01"]);
    await game("wish", { status: "WISHLIST", score: 10 });
    await game("nine", { score: 9, meta: '{\"hours\":900}' });
    await game("ten", { score: 10 });
    await game("short", { score: 8, meta: '{\"hours\":5}' });
    await game("long", { score: 8, meta: '{\"hours\":100}' });
    await game("unknown", { score: 8 });
    await game("running", {
      score: 8,
      meta: '{\"hours\":3000}',
      pace: "MAIN",
    });

    const list = (await service.listPage("games"))!.items;
    const titles = list.map(({ title }) => title);
    expect(titles.slice(0, 3)).toEqual(["ten", "nine", "long"]);
    expect(titles.slice(3, 5).toSorted()).toEqual(["running", "unknown"]);
    expect(titles.slice(5)).toEqual(["short", "wish"]);

    // The same order as the board itself.
    const weights = list
      .filter(({ status }) => status !== "WISHLIST")
      .map(({ score, hours, pace }) =>
        loveWeight(score!, hours, pace !== null),
      );
    expect(weights).toEqual(weights.toSorted((one, other) => other - one));
  });

  it("puts entries without a value last in every order", async () => {
    expect(await titles({})).toEqual(["c", "a", "b", "d"]);
    // Equal scores fall back to the finish date.
    expect(await titles({ sort: "score" })).toEqual(["c", "b", "a", "d"]);
    expect(await titles({ sort: "year" })).toEqual(["a", "d", "b", "c"]);
  });

  it("combines filters, and counts what they leave", async () => {
    expect(await titles({ status: "DONE" })).toEqual(["a", "b"]);
    expect(await titles({ year: 2001 })).toEqual(["a", "d"]);
    expect(await titles({ tag: "童年", sort: "score" })).toEqual(["b", "a"]);
    expect(await titles({ tag: "童年", year: 2001 })).toEqual(["a"]);
    // Other facets are no tags, and a tag matches as a whole.
    for (const tag of ["剧情", "童", "' OR 1=1 --"]) {
      expect(await titles({ tag })).toEqual([]);
    }
    expect(
      await service.listPage("movies", { ...DEFAULT_LIST_QUERY, year: 2001 }),
    ).toMatchObject({ total: 2, totalPages: 1 });
  });

  it("offers the values of the whole category, whatever is chosen", async () => {
    for (const status of [null, "DOING"] as const) {
      const list = await service.listPage("movies", {
        ...DEFAULT_LIST_QUERY,
        status,
      });
      expect(list!.filterValues).toEqual({
        types: ["FILM"],
        statuses: ["WISHLIST", "DONE", "DROPPED"],
        years: [2001, 1999],
        lacksYear: true,
        tags: ["Noir", "童年"],
      });
    }
  });
});

describe("life list markup", () => {
  const bare: PublicItem = {
    id: "abc123def456",
    type: "FILM",
    title: "活着",
    original: null,
    creator: null,
    year: null,
    status: "DONE",
    pace: null,
    score: null,
    hours: null,
    facts: BLANK_FACTS,
    tags: [],
    category: "movies",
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
        list: listOf([item]),
      }),
    );

  const page = (items: PublicItem[], patch: Partial<PublicItemPage>) =>
    renderToStaticMarkup(
      ItemGrid({ category: "movies", list: listOf(items, patch) }),
    );
  const selects = (html: string) =>
    [...html.matchAll(/<select[^>]* name="(\w+)"/g)].map(([, name]) => name);

  it("shows only the controls that change something", () => {
    const offered = (patch: Partial<PublicItemPage["filterValues"]>) =>
      selects(
        page([bare], {
          filterValues: {
            types: ["FILM"],
            statuses: ["DONE"],
            years: [2001],
            lacksYear: false,
            tags: [],
            ...patch,
          },
        }),
      );

    // One status and one year, shared by all.
    expect(offered({})).toEqual([]);
    expect(offered({ statuses: ["DONE", "DOING"] })).toEqual([
      "status",
      "sort",
    ]);
    expect(offered({ years: [2001, 1999] })).toEqual(["year", "sort"]);
    // One value still tells the entries that have it from those without.
    expect(offered({ lacksYear: true })).toEqual(["year", "sort"]);
    expect(offered({ tags: ["a"] })).toEqual(["tag", "sort"]);
    expect(selects(page([bare, bare], {}))).toEqual(["sort"]);
  });

  it("keeps the choice on its page links and on offer", () => {
    const html = page([bare], {
      query: {
        type: null,
        status: "DONE",
        year: 1990,
        tag: "老",
        sort: "score",
        page: 2,
      },
      total: 150,
      totalPages: 3,
    });
    const search = "status=done&amp;year=1990&amp;tag=%E8%80%81&amp;sort=score";

    expect(html).toContain(`href="/life/movies?${search}"`);
    expect(html).toContain(`href="/life/movies?${search}&amp;page=3"`);
    expect(html).toContain('<option value="1990" selected="">1990 年</option>');
    expect(html).toContain('<option value="done" selected="">看过</option>');
    // Clearing keeps the order.
    expect(html).toMatch(/href="\/life\/movies\?sort=score"[^>]*>.*清除筛选/);
  });

  it("links every category with its number of entries", () => {
    const html = page([bare], {});
    expect(html).toMatch(
      /<a aria-current="page" href="\/life\/movies">影视<span[^>]*>1<\/span><\/a><a href="\/life\/books">书籍<span[^>]*>0</,
    );
  });

  it("speaks of reading on the book pages", () => {
    const html = renderToStaticMarkup(
      ItemGrid({
        category: "books",
        list: listOf([{ ...bare, category: "books", status: "WISHLIST" }], {
          query: { ...DEFAULT_LIST_QUERY, status: "WISHLIST" },
          filterValues: {
            types: ["BOOK"],
            statuses: ["DONE", "WISHLIST"],
            years: [],
            lacksYear: true,
            tags: [],
          },
        }),
      }),
    );
    for (const text of ["想读", "读过", "最近读完", "找到 1 本。"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("看");
  });

  it("lists songs as rows with the owner's line, without empty frames", () => {
    const song: PublicItem = {
      ...bare,
      title: "Automatic",
      creator: "宇多田光",
      year: 1998,
      recommendation: "十五岁写的。",
    };
    const render = (item: PublicItem) =>
      renderToStaticMarkup(
        ItemGrid({ category: "music", list: listOf([item]) }),
      );
    expect(render(song)).toContain("宇多田光 · 1998");
    expect(render(song)).toContain("十五岁写的。");
    expect(render(song)).not.toContain("life-cover");

    address.category = "music";
    const card = (item: PublicItem) =>
      renderToStaticMarkup(ItemCard({ category: "music", item, over: false }));
    expect(card(song)).not.toContain("life-cover");
    expect(card({ ...song, cover: COVER })).toContain("life-cover--square");
    const source = { name: "Apple Music", url: "https://music.apple.com/hk/a" };
    expect(card({ ...song, source })).toContain("在 Apple Music 上听");
    address.category = "movies";
  });

  it("names a classical work the way a programme does", () => {
    const track: PublicItem = {
      ...bare,
      title: "第十四钢琴奏鸣曲",
      creator: "贝多芬",
      year: 1801,
      facts: {
        ...BLANK_FACTS,
        nickname: "月光",
        catalogue: "Op. 27 No. 2",
        country: "德国",
        movement: "第一乐章，持续的柔板",
        performers: "肯普夫",
      },
    };
    const row = renderToStaticMarkup(
      ItemGrid({ category: "music", list: listOf([track]) }),
    );
    expect(row).toContain("第十四钢琴奏鸣曲「月光」");
    expect(row).toContain("贝多芬 · Op. 27 No. 2 · 1801");

    address.category = "music";
    const card = (item: PublicItem) =>
      renderToStaticMarkup(ItemCard({ category: "music", item, over: false }));
    expect(card(track)).toContain("贝多芬 · Op. 27 No. 2 · 1801 · 德国");
    expect(card(track)).toContain("第一乐章，持续的柔板");
    expect(card(track)).toContain("演奏：肯普夫");
    // An empty field is left out.
    const blank = { ...BLANK_FACTS, catalogue: "Op. 27 No. 2" };
    expect(card({ ...track, facts: blank })).not.toMatch(/「|演奏|德国/);
    address.category = "movies";
  });

  it("tells an empty result from an empty category", () => {
    const empty = page([], {
      query: { ...DEFAULT_LIST_QUERY, tag: "gone" },
    });
    expect(empty).toContain("没有符合条件的内容。");
    expect(empty.match(/清除筛选/g)).toHaveLength(1);
    expect(page([], {})).toContain("还没有内容。");
    expect(page([], {})).not.toContain("清除筛选");
  });

  it("leaves out empty values", () => {
    for (const html of [card(bare), grid(bare)]) {
      expect(html).toContain("活着");
      // The page has "看过" on every stub; a card says it only for a repeat.
      expect(html).not.toMatch(/null|undefined|评分|弃/);
    }
  });

  it("prints a ticket with what is known of a film", () => {
    const film: PublicItem = {
      ...bare,
      title: "花样年华",
      original: { title: "In the Mood for Love", language: "en" },
      creator: "王家卫",
      year: 2000,
      score: 10,
      facts: { ...BLANK_FACTS, country: "中国香港 / 法国", cast: "梁朝伟" },
      timesSeen: 3,
      viewings: [
        { startedOn: null, finishedOn: "2026-12-20", city: "伦敦" },
        { startedOn: null, finishedOn: "2019", city: null },
      ],
    };
    const html = grid(film);
    expect(html).toContain('data-stock="zh"');
    for (const text of ["2026.12.20", "伦敦", "梁朝伟", "看过 3 次", "2026<"]) {
      expect(html).toContain(text);
    }
    expect(html.match(/<i><\/i>/g)).toHaveLength(3);
    expect(html).not.toContain("法国");
    // More holes than two rows hold become a number.
    const often = grid({ ...film, timesSeen: 11 });
    expect(often).not.toContain("<i>");
    expect(often).toContain("看过 11 次");
  });

  it("groups tickets by year only in the order of the dates", () => {
    const seen = (id: string, finishedOn: string | null): PublicItem => ({
      ...bare,
      id,
      viewings: finishedOn ? [{ startedOn: null, finishedOn, city: null }] : [],
    });
    const items = [seen("a", "2026-12"), seen("b", "2026"), seen("c", null)];
    // A repeat that is still going on must not hide the last finish.
    const again = seen("d", "2026-11");
    again.viewings.unshift({
      startedOn: "2026-12",
      finishedOn: null,
      city: null,
    });
    const headings = (html: string) =>
      [...html.matchAll(/tickets__year">([^<]+)<span>([^<]+)/g)].map(
        ([, year, size]) => `${year} ${size}`,
      );
    expect(headings(page(items, {}))).toEqual(["2026 2 张", "没有日期 1 张"]);
    expect(headings(page([again, items[1]], {}))).toEqual(["2026 2 张"]);
    expect(page([again], {})).toContain("2026.11");
    const byScore = page(items, {
      query: { ...DEFAULT_LIST_QUERY, sort: "score" },
    });
    expect(headings(byScore)).toEqual([]);
  });

  it.each([
    ["中国台湾 / 日本", "zh"],
    ["韩国", "ea"],
    ["英国", "en"],
    ["伊朗", "eu"],
    ["", "none"],
  ])("prints %s on its own paper", (country, stock) => {
    expect(stockOf(country).id).toBe(stock);
  });

  it("marks a work that is not finished, and rates it", () => {
    const item: PublicItem = { ...bare, status: "DROPPED", score: 3 };

    for (const html of [card(item), grid(item)]) {
      expect(html).toContain("弃了");
      expect(html).toMatch(/评分<\/span>3/);
    }
  });

  it("tells how a long-running game goes, and since when", () => {
    address.category = "games";
    const game = (patch: Partial<PublicItem>) =>
      renderToStaticMarkup(
        ItemCard({
          category: "games",
          item: { ...bare, timesSeen: 0, ...patch },
          over: false,
        }),
      ).replace(/<[^>]+>/g, "|");
    const joined = { startedOn: "2023-04-26", finishedOn: null, city: null };

    expect(
      game({ pace: "MAIN", status: "DOING", hours: 358, viewings: [joined] }),
    ).toMatch(/主力 · 358 小时.*2023年4月26日\|+入坑/);
    expect(game({ pace: "CASUAL", status: "DOING" })).toContain("偶尔玩");
    expect(game({ pace: "CASUAL", status: "WISHLIST" })).toContain("待玩");
    expect(
      game({
        pace: "MAIN",
        status: "DONE",
        score: 9,
        viewings: [{ ...joined, finishedOn: "2025" }],
      }),
    ).toMatch(/退游.*9.*2023年4月26日\|+至\|+2025年/);
    expect(game({ status: "DROPPED" })).toContain("放下了");
    address.category = "movies";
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
