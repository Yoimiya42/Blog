import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  applyFill,
  toFill,
  untouchedFields,
  type CoverChange,
  type FillField,
  type WorkChange,
} from "@/features/item/fill";
import { isInOrder, parsePartialDate } from "@/features/item/partial-date";
import {
  BLANK_FACTS,
  ItemAccessDeniedError,
  timesSeen,
  toItemInput,
  type ExperienceInput,
  type Item,
  type ItemErrorKey,
  type ItemInput,
} from "@/features/item/schema";
import {
  createItemRepository,
  type ItemRepository,
} from "@/features/item/server/item.repository";
import {
  createItemService,
  newItemId,
  type ItemCoverStore,
  type ItemService,
} from "@/features/item/server/item.service";
import type { Work, WorkLookup } from "@/lib/metadata";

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
/** Answers of the source by asked id. An unknown id is `unavailable`. */
let works: Record<string, WorkLookup>;
let lookups: string[];
/** Ids of live covers. A fetch of an address with "bad" in it fails. */
let live: Set<string>;

async function addCover(id: string): Promise<string> {
  await database.db
    .prepare(
      `INSERT INTO media (id, kind, storage_key, mime_type, width, height, size_bytes)
       VALUES (?1, 'COVER', ?1, 'image/jpeg', 200, 300, 1)`,
    )
    .bind(id)
    .run();
  live.add(id);
  return id;
}

const covers: ItemCoverStore = {
  fetch: async (_actor, url) => {
    if (url.includes("bad")) throw new Error("no such cover");
    return addCover(`${url}#${live.size}-${clock}`);
  },
  isLive: async (id) => live.has(id),
  remove: async (_actor, id) => {
    live.delete(id);
  },
};

const work = (id: string, patch: Partial<Work> = {}): Work => ({
  source: "NEODB",
  id,
  url: `https://neodb.social/movie/${id}`,
  type: "FILM",
  title: "花样年华",
  originalTitle: "花樣年華",
  originalLanguage: "yue",
  creator: "王家卫",
  year: 2000,
  coverUrl: null,
  ...patch,
});
const pick = (id: string, filled: FillField[] = []): WorkChange => ({
  kind: "pick",
  source: "NEODB",
  id,
  filled,
});

const input = (patch: Partial<ItemInput> = {}): ItemInput => ({
  type: "FILM",
  title: "霸王别姬",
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
  ...patch,
});

const viewing = (patch: Partial<ExperienceInput> = {}): ExperienceInput => ({
  id: "",
  startedOn: "",
  finishedOn: "",
  city: "",
  ...patch,
});
const viewings = (...list: Partial<ExperienceInput>[]) => ({
  experiences: list.map(viewing),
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
  works = {};
  lookups = [];
  live = new Set();
  service = createItemService({
    items,
    isOwner: (actor) => actor?.user.role === "OWNER",
    lookUpWork: async (_source, id) => {
      lookups.push(id);
      return works[id] ?? { ok: false, reason: "unavailable" };
    },
    covers,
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

describe("filling the form (FR-LIFE-08)", () => {
  it("changes empty fields only, and keeps a title with its language", () => {
    const stored = input({ title: "Mine", creator: "" });
    const { values, filled } = applyFill(stored, toFill(work("a")), {});

    expect(values).toMatchObject({
      type: "FILM",
      title: "Mine",
      originalTitle: "花樣年華",
      originalLanguage: "yue",
      creator: "王家卫",
      year: "2000",
    });
    expect(filled).not.toHaveProperty("title");

    const typed = input({ originalTitle: "Mine", originalLanguage: "" });
    expect(applyFill(typed, toFill(work("a")), {}).values).toMatchObject({
      originalTitle: "Mine",
      originalLanguage: "",
    });
  });

  it("fills a classical track with its work, and keeps its own name", () => {
    const track = work("a", {
      type: "CLASSICAL",
      title: "Nocturnes, Op. 9: No. 2 in E-Flat Major",
      originalTitle: null,
      originalLanguage: null,
      creator: "鲁宾斯坦",
      year: 1967,
    });
    const programme = {
      composer: "肖邦",
      country: "波兰",
      title: "降 E 大调夜曲",
      nickname: "",
      catalogue: "Op. 9 No. 2",
      movement: "",
      year: 1830,
    };
    expect(toFill({ ...track, programme })).toEqual({
      type: "CLASSICAL",
      title: "降 E 大调夜曲",
      originalTitle: track.title,
      originalLanguage: "en",
      creator: "肖邦",
      year: "1830",
      nickname: "",
      catalogue: "Op. 9 No. 2",
      country: "波兰",
      movement: "",
      performers: "鲁宾斯坦",
      length: "",
    });
    // Unknown composer: the performer is not the creator of the work.
    expect(toFill(track)).toMatchObject({
      title: track.title,
      originalTitle: "",
      creator: "",
      year: "",
      performers: "鲁宾斯坦",
    });
    // What the owner typed stays.
    const typed = input({ title: "夜曲", catalogue: "B. 54" });
    expect(
      applyFill(typed, toFill({ ...track, programme }), {}).values,
    ).toMatchObject({ title: "夜曲", catalogue: "B. 54", country: "波兰" });
  });

  it("replaces what an earlier pick filled, not what was typed since", () => {
    const first = applyFill(input({ title: "" }), toFill(work("a")), {
      type: "FILM",
    });
    const edited = { ...first.values, creator: "Typed" };
    const next = toFill(
      work("b", { type: "SERIES", title: "繁花", creator: "X", year: null }),
    );
    const second = applyFill(edited, next, first.filled);

    expect(second.values).toMatchObject({
      type: "SERIES",
      title: "繁花",
      creator: "Typed",
      year: "",
    });
    expect(
      untouchedFields({ ...second.values, title: "Other" }, second.filled),
    ).toEqual(["type", "originalTitle", "originalLanguage", "year"]);
  });

  it("leaves out an original title whose language the form lacks", () => {
    expect(toFill(work("a", { originalLanguage: "is" }))).toMatchObject({
      originalTitle: "",
      originalLanguage: "",
    });
  });
});

describe("picked works (ADR-0046)", () => {
  it("stores the source's answer, not the browser's facts", async () => {
    works.a = { ok: true, work: work("a") };
    const result = await service.create(
      OWNER,
      input({ title: "Forged", creator: "Typed", year: "1999" }),
      pick("a", ["title", "year"]),
    );

    expect(result).toMatchObject({
      ok: true,
      item: {
        title: "花样年华",
        year: 2000,
        creator: "Typed",
        work: {
          source: "NEODB",
          externalId: "a",
          url: "https://neodb.social/movie/a",
        },
      },
    });
  });

  it("writes nothing when the source fails, and a hand-typed save works", async () => {
    const failed = await service.create(OWNER, input(), pick("a"));
    expect(failed).toMatchObject({
      reason: "work_failed",
      failure: "unavailable",
    });
    expect(await items.count("")).toBe(0);

    expect((await create()).work).toBeNull();
  });

  it("reads the form before it asks the source", async () => {
    const result = await service.create(
      OWNER,
      input(viewings({ finishedOn: "2025-13" })),
      pick("a"),
    );
    expect(result).toMatchObject({ reason: "invalid" });
    expect(lookups).toEqual([]);
  });

  it("finds the entry of a known work, also under a merged id", async () => {
    works.a = { ok: true, work: work("a") };
    works.old = { ok: true, work: work("a") };
    const first = await service.create(OWNER, input(), pick("a"));
    if (!first.ok) throw new Error("not created");
    const listed = { ok: false, reason: "listed", itemId: first.item.id };

    expect(await service.pickWork(OWNER, "NEODB", "a", null)).toEqual(listed);
    expect(await service.pickWork(OWNER, "NEODB", "old", null)).toEqual(listed);
    expect(await service.create(OWNER, input(), pick("a"))).toEqual(listed);

    // The entry itself may be filled again.
    expect(
      await service.pickWork(OWNER, "NEODB", "a", first.item.id),
    ).toMatchObject({ ok: true, fill: { title: "花样年华" } });

    // A deleted entry frees its work.
    await service.remove(OWNER, first.item.id);
    expect(await service.pickWork(OWNER, "NEODB", "a", null)).toMatchObject({
      ok: true,
    });
  });

  it("names the other entry when two tabs save one work at once", async () => {
    works.a = { ok: true, work: work("a") };
    const mine = await create();
    let rival = "";
    const racing = createItemService({
      items,
      isOwner: () => true,
      // The other tab saves while this one waits for the source.
      lookUpWork: async () => {
        const saved = await service.create(OWNER, input(), pick("a"));
        if (saved.ok) rival = saved.item.id;
        return works.a;
      },
      covers,
    });

    const created = await racing.create(OWNER, input(), pick("a"));
    expect(rival).not.toBe("");
    expect(created).toEqual({ ok: false, reason: "listed", itemId: rival });

    await service.remove(OWNER, rival);
    const updated = await racing.update(
      OWNER,
      mine.id,
      input({ title: "Changed" }),
      mine.updatedAt,
      pick("a"),
    );
    expect(updated).toEqual({ ok: false, reason: "listed", itemId: rival });
    expect((await items.findById(mine.id))?.title).toBe(mine.title);
  });

  it("keeps, replaces, and removes the link of an entry", async () => {
    works.a = { ok: true, work: work("a") };
    works.b = { ok: true, work: work("b") };
    const created = await service.create(OWNER, input(), pick("a"));
    if (!created.ok) throw new Error("not created");
    let item = created.item;
    const save = async (change?: WorkChange) => {
      const result = await service.update(
        OWNER,
        item.id,
        toItemInput(item),
        item.updatedAt,
        change,
      );
      if (!result.ok) throw new Error(JSON.stringify(result));
      item = result.item;
      return item.work?.externalId ?? null;
    };

    expect(await save()).toBe("a");
    expect(await save(pick("b"))).toBe("b");
    expect(await save({ kind: "remove" })).toBeNull();
  });
});

describe("covers (ADR-0048)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    works.a = { ok: true, work: work("a", { coverUrl: "https://a" }) };
    works.bad = { ok: true, work: work("bad", { coverUrl: "https://bad" }) };
    works.none = { ok: true, work: work("none") };
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const add = async (change?: WorkChange) => {
    const result = await service.create(OWNER, input(), change);
    if (!result.ok) throw new Error(JSON.stringify(result));
    return result;
  };
  const edit = async (
    { id }: Item,
    cover?: CoverChange,
    change?: WorkChange,
  ) => {
    const item = (await items.findById(id))!;
    const result = await service.update(
      OWNER,
      id,
      toItemInput(item),
      item.updatedAt,
      change,
      cover,
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    // What a visitor's page would read.
    const stored = (await items.findById(id))!.coverId;
    expect(result.item.coverId).toBe(stored);
    return { ...result, stored };
  };

  it("stores the cover of a picked work", async () => {
    const { item, coverFailed } = await add(pick("a"));

    expect(coverFailed).toBe(false);
    expect([...live]).toEqual([item.coverId]);
    expect((await items.findById(item.id))?.coverId).toBe(item.coverId);
  });

  it.each(["bad", "none"])(
    "saves the entry without its cover: %s",
    async (id) => {
      const { item, coverFailed } = await add(pick(id));

      expect(coverFailed).toBe(true);
      expect(await items.findById(item.id)).toMatchObject({ coverId: null });
    },
  );

  it("never takes a cover from a source that may not share it", async () => {
    works.song = {
      ok: true,
      work: work("song", { source: "APPLE", type: "SONG" }),
    };
    const { item, coverFailed } = await add({
      kind: "pick",
      source: "APPLE",
      id: "song",
      filled: [],
    });
    expect([item.coverId, coverFailed]).toEqual([null, false]);
  });

  it("tries again on request, and replaces the old cover", async () => {
    const { item } = await add(pick("bad"));
    works.bad = works.a;
    const first = await edit(item, { kind: "fetch" });
    expect(first.coverFailed).toBe(false);

    const second = await edit(item, { kind: "fetch" });
    expect(second.stored).not.toBe(first.stored);
    expect([...live]).toEqual([second.stored]);

    // A failed try costs nothing.
    works.bad = { ok: false, reason: "busy" };
    const third = await edit(item, { kind: "fetch" });
    expect(third).toMatchObject({ coverFailed: true, stored: second.stored });
    expect([...live]).toEqual([second.stored]);
  });

  it("keeps a cover when another work is picked, unless it is gone", async () => {
    const { item } = await add();
    const mine = await addCover("mine");
    await edit(item, { kind: "upload", mediaId: mine });

    expect((await edit(item, undefined, pick("a"))).stored).toBe(mine);

    // Deleted in the library.
    live.delete(mine);
    expect((await edit(item, undefined, pick("a"))).stored).not.toBe(mine);
  });

  it("takes only a live cover that no entry uses", async () => {
    const first = (await add(pick("a"))).item;
    const second = (await add()).item;

    for (const mediaId of ["unknown", first.coverId!]) {
      const result = await edit(second, { kind: "upload", mediaId });
      expect(result).toMatchObject({ coverFailed: true, stored: null });
    }
    expect(live.has(first.coverId!)).toBe(true);
  });

  it("never puts a slow cover on an entry that changed meanwhile", async () => {
    works.b = { ok: true, work: work("b", { coverUrl: "https://b" }) };
    const fetchNow = covers.fetch;
    // While the first cover loads, another tab picks a different work.
    vi.spyOn(covers, "fetch").mockImplementationOnce(async (...args) => {
      const [item] = await items.list("", 1, 0);
      await edit(item, undefined, pick("b"));
      return fetchNow(...args);
    });

    const { item, coverFailed } = await add(pick("a"));
    const stored = (await items.findById(item.id))!;
    expect(coverFailed).toBe(true);
    expect(stored.work?.externalId).toBe("b");
    expect(stored.coverId).toMatch(/^https:\/\/b/);
    expect([...live]).toEqual([stored.coverId]);
  });

  it("drops a cover on request and with its entry", async () => {
    const first = (await add(pick("a"))).item;
    expect((await edit(first, { kind: "remove" })).stored).toBeNull();
    expect(live.size).toBe(0);

    await edit(first, { kind: "fetch" });
    expect(live.size).toBe(1);
    await service.remove(OWNER, first.id);
    expect(live.size).toBe(0);
  });

  it("deletes the entry even when its cover cannot be deleted", async () => {
    const { item } = await add(pick("a"));
    vi.spyOn(covers, "remove").mockRejectedValueOnce(new Error("r2 down"));

    expect(await service.remove(OWNER, item.id)).toBe(true);
    expect(await items.findById(item.id)).toBeNull();
  });

  it("names the live entry that uses an image", async () => {
    const { item } = await add(pick("a"));

    expect(await service.findReferencingMedia(item.coverId!)).toEqual([
      { id: item.id, title: item.title, href: `/admin/life/${item.id}` },
    ]);
    expect(await service.findReferencingMedia("other")).toEqual([]);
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
      ...viewings({ finishedOn: "2025-10", city: "London" }),
    });
    const item = await create(typed);

    expect(item).toMatchObject({
      year: 2001,
      score: 10,
      tags: ["ghibli", "童年"],
    });
    const back = toItemInput((await service.get(OWNER, item.id))!);
    expect(back.experiences[0].id).not.toBe("");
    back.experiences[0].id = "";
    expect(back).toEqual(typed);
  });

  it("needs only a title, a type, and a status", async () => {
    expect(await create()).toMatchObject({
      originalTitle: null,
      creator: null,
      year: null,
      score: null,
      recommendation: "",
      tags: [],
      experiences: [],
    });
  });

  it.each<[Partial<ItemInput>, ItemErrorKey]>([
    [{ title: "  " }, "title"],
    [{ title: "x".repeat(201) }, "title"],
    [{ type: "OPERA" }, "type"],
    [{ type: "toString" }, "type"],
    [{ status: "PAUSED" }, "status"],
    [{ score: "0" }, "score"],
    [{ score: "11" }, "score"],
    [{ score: "7.5" }, "score"],
    [{ type: "GAME", pace: "OFTEN" }, "pace"],
    [{ type: "GAME", pace: "MAIN", status: "DROPPED" }, "status"],
    [{ type: "GAME", hours: "0" }, "hours"],
    [{ type: "GAME", hours: "1.5" }, "hours"],
    [{ type: "GAME", hours: "123456" }, "hours"],
    [{ year: "204" }, "year"],
    [{ year: "2040" }, "year"],
    [{ originalTitle: "Ran" }, "originalLanguage"],
    [{ recommendation: "x".repeat(501) }, "recommendation"],
    [{ tags: "!!!" }, "tags"],
    [viewings({ finishedOn: "2025-02-30" }), "experiences.0.finishedOn"],
    [viewings({}, { startedOn: "2025-13" }), "experiences.1.startedOn"],
    [
      viewings({ startedOn: "2025-10", finishedOn: "2025-09" }),
      "experiences.0.finishedOn",
    ],
    [viewings({}, { city: "x".repeat(81) }), "experiences.1.city"],
    [viewings(...Array.from({ length: 51 }, () => ({}))), "experiences"],
  ])("refuses %o", async (patch, field) => {
    expect(Object.keys(await errorsOf(patch))).toEqual([field]);
    expect(await items.count("")).toBe(0);
  });

  it("keeps the pace and the hours of a game, and of nothing else", async () => {
    const played = { pace: "CASUAL", hours: "358", status: "DOING" };
    const game = await create({ type: "GAME", ...played });
    expect(game).toMatchObject({ pace: "CASUAL", hours: 358 });
    expect(toItemInput(game)).toMatchObject(played);
    expect(await create(played)).toMatchObject({ pace: null, hours: null });

    // Fields that a later release stores beside the hours survive a save.
    await database.db
      .prepare("UPDATE item SET meta = json_set(meta, '$.other', 1)")
      .run();
    const left = await service.update(
      OWNER,
      game.id,
      input({ type: "GAME", pace: "CASUAL", status: "DONE" }),
      game.updatedAt,
    );
    expect(left).toMatchObject({
      ok: true,
      item: { status: "DONE", pace: "CASUAL", hours: null },
    });
    const { meta } = (await database.db
      .prepare("SELECT meta FROM item WHERE id = ?")
      .bind(game.id)
      .first<{ meta: string }>())!;
    expect(JSON.parse(meta)).toEqual({ other: 1 });

    // A game without an end is not finished again.
    expect(await service.addViewing(OWNER, game.id, "2026-12-28")).toBe(
      "refused",
    );
    expect(timesSeen(game)).toBe(0);
  });

  it("keeps the programme of a classical track, and of nothing else", async () => {
    const programme = {
      nickname: "月光",
      catalogue: "Op. 27 No. 2",
      country: "德国",
      movement: "第一乐章",
      performers: "肯普夫",
    };
    const item = await create({ type: "CLASSICAL", ...programme });
    expect(item.facts).toEqual({ ...BLANK_FACTS, ...programme });
    expect(toItemInput(item)).toMatchObject(programme);
    expect((await create({ type: "SONG", ...programme })).facts).toEqual(
      BLANK_FACTS,
    );

    const result = await service.update(
      OWNER,
      item.id,
      input({ type: "CLASSICAL", catalogue: "Op. 27 No. 2" }),
      item.updatedAt,
    );
    expect(result.ok && result.item.facts).toEqual({
      ...BLANK_FACTS,
      catalogue: "Op. 27 No. 2",
    });
    expect(
      Object.keys(
        await errorsOf({ type: "CLASSICAL", performers: "x".repeat(201) }),
      ),
    ).toEqual(["performers"]);
  });

  it("keeps the facts of each type, in the shape the displays need", async () => {
    const all = {
      country: "日本",
      cast: "梁朝伟",
      pages: "320",
      length: "5:12",
    };
    const kept = async (type: string) =>
      Object.entries((await create({ type, ...all })).facts)
        .filter(([, text]) => text !== "")
        .map(([field]) => field);
    expect(await kept("FILM")).toEqual(["country", "cast"]);
    expect(await kept("BOOK")).toEqual(["country", "pages"]);
    expect(await kept("GAME")).toEqual([]);
    expect(await kept("SONG")).toEqual(["length"]);

    const wrong = [
      { type: "BOOK", pages: "many" },
      { type: "SONG", length: "5:72" },
      { type: "FILM", cast: "x".repeat(201) },
    ];
    expect(
      await Promise.all(
        wrong.map(async (patch) => Object.keys(await errorsOf(patch))),
      ),
    ).toEqual([["pages"], ["length"], ["cast"]]);
  });

  it("requires the owner for every call", async () => {
    const { id, updatedAt } = await create();

    for (const actor of [VISITOR, null, undefined]) {
      for (const call of [
        () => service.listForOwner(actor, 1),
        () => service.get(actor, id),
        () => service.listTags(actor),
        () => service.pickWork(actor, "NEODB", "a", null),
        () => service.create(actor, input()),
        () => service.update(actor, id, input(), updatedAt),
        () => service.addViewing(actor, id, "2026-12-28"),
        () => service.remove(actor, id),
      ]) {
        await expect(call()).rejects.toThrow(ItemAccessDeniedError);
      }
    }
    expect(await items.count("")).toBe(1);
  });

  describe("viewings (FR-LIFE-14)", () => {
    const save = async (item: Item, experiences: ExperienceInput[]) => {
      const result = await service.update(
        OWNER,
        item.id,
        input({ experiences }),
        item.updatedAt,
      );
      if (!result.ok) throw new Error(JSON.stringify(result));
      return result.item;
    };

    it("lists the newest first, and a vaguer date after the exact ones", async () => {
      const { experiences } = await create(
        viewings(
          {},
          { finishedOn: "2024" },
          { finishedOn: "2025" },
          { finishedOn: "2025-10-03" },
          { startedOn: "2025-12" },
          { finishedOn: "2025-10" },
        ),
      );

      expect(experiences.map((one) => one.finishedOn ?? one.startedOn)).toEqual(
        ["2025-12", "2025-10-03", "2025-10", "2025", "2024", null],
      );
    });

    it("adds, changes, and deletes one without touching the others", async () => {
      const item = await create(
        viewings(
          { finishedOn: "2025", city: "Leeds" },
          { finishedOn: "2020-01-02" },
        ),
      );
      const [newer, older] = toItemInput(item).experiences;

      const added = await save(item, [
        viewing({ finishedOn: "2026-12-28" }),
        newer,
        older,
      ]);
      expect(added.experiences.slice(1)).toEqual(item.experiences);

      const changed = await save(added, [
        toItemInput(added).experiences[0],
        { ...newer, finishedOn: "", city: "" },
        older,
      ]);
      // Cleared, it is still a viewing; its date is unknown.
      expect(changed.experiences).toEqual([
        added.experiences[0],
        item.experiences[1],
        { id: newer.id, startedOn: null, finishedOn: null, city: null },
      ]);

      const deleted = await save(changed, [older]);
      expect(deleted.experiences).toEqual([item.experiences[1]]);
    });

    it("never writes to a viewing of another entry", async () => {
      const other = await create(viewings({ finishedOn: "2020" }));
      const mine = await create(viewings({ finishedOn: "2021" }));
      const [stolen] = toItemInput(other).experiences;
      const [own] = toItemInput(mine).experiences;

      const saved = await save(mine, [
        { ...stolen, finishedOn: "1999" },
        own,
        { ...own, finishedOn: "1998" },
      ]);
      expect(new Set(saved.experiences.map(({ id }) => id)).size).toBe(3);
      expect(saved.experiences.map(({ id }) => id)).not.toContain(stolen.id);
      expect(await service.get(OWNER, other.id)).toEqual(other);
    });

    it("saves as many as the form allows", async () => {
      const dates = Array.from({ length: 50 }, (_, index) => ({
        finishedOn: String(1950 + index),
      }));
      const item = await create(viewings(...dates));

      expect(item.experiences).toHaveLength(50);
      expect(await service.addViewing(OWNER, item.id, "2026-12-28")).toBe(
        "refused",
      );
    });

    it("adds one from the list, and a second tap adds none", async () => {
      const item = await create(
        viewings({ finishedOn: "2020", city: "Leeds" }),
      );
      const add = (date: string, id = item.id) =>
        service.addViewing(OWNER, id, date);

      expect(await Promise.all([add("2026-12-28"), add("2026-12-28")])).toEqual(
        expect.arrayContaining(["added", "refused"]),
      );
      const now = (await service.get(OWNER, item.id))!;
      expect(now.experiences).toEqual([
        expect.objectContaining({ finishedOn: "2026-12-28", city: null }),
        item.experiences[0],
      ]);

      for (const date of ["2026", "2026-12", "2026-02-30", "x"]) {
        expect(await add(date)).toBe("refused");
      }
      expect(await add("2026-12-28", "missing")).toBe("not_found");

      // A form opened before the tap would delete the new viewing.
      expect(
        await service.update(OWNER, item.id, toItemInput(item), item.updatedAt),
      ).toEqual({ ok: false, reason: "conflict" });
    });

    it("counts the first viewing of a finished entry that never stored it", async () => {
      const add = async (status: string) => {
        const { id } = await create({ status });
        await service.addViewing(OWNER, id, "2026-12-28");
        await service.addViewing(OWNER, id, "2026-12-28");
        return (await service.get(OWNER, id))!.experiences.map(
          ({ finishedOn }) => finishedOn,
        );
      };

      expect(await add("DONE")).toEqual(["2026-12-28", null]);
      // Nothing says that a wish was seen before.
      expect(await add("WISHLIST")).toEqual(["2026-12-28"]);
    });

    it.each([
      ["DONE", 3],
      ["DOING", 1],
      ["WISHLIST", 1],
      ["DROPPED", 0],
    ] as const)("counts the viewings of a %s work: %i", (status, times) => {
      const dates = ["2025", null, null];
      expect(
        timesSeen({
          status,
          pace: null,
          experiences: dates.map((finishedOn) => ({ finishedOn })),
        }),
      ).toBe(times);
    });
  });

  it("refuses a stale edit and writes nothing", async () => {
    const item = await create({
      tags: "first",
      ...viewings({ finishedOn: "2024" }),
    });
    await service.update(
      OWNER,
      item.id,
      input({
        title: "Newer",
        tags: "newer",
        ...viewings({ finishedOn: "2025" }),
      }),
      item.updatedAt,
    );
    const before = await service.get(OWNER, item.id);

    for (const patch of [
      { title: "Stale", tags: "stale", ...viewings({ finishedOn: "2020" }) },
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

  it("knows whether a live entry exists", async () => {
    expect(await items.hasAny()).toBe(false);
    const { id } = await create();
    expect(await items.hasAny()).toBe(true);
    await service.remove(OWNER, id);
    expect(await items.hasAny()).toBe(false);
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
