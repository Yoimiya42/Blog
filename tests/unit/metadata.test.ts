import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  downloadCover,
  lookUpSongs,
  lookUpWork,
  searchWorks,
} from "@/lib/metadata";
import { MAX_COVER_BYTES } from "@/lib/metadata/cover";
import { appleSearchUrl, readAppleSongs } from "@/lib/metadata/apple";
import { readBangumiWork } from "@/lib/metadata/bangumi";
import { readNeodbWork } from "@/lib/metadata/neodb";

// Shapes and values as the two services sent them on 2026-12-28.
const FILM = {
  type: "Movie",
  uuid: "3lfsaPPZ1kXX09dPlzU2YQ",
  url: "/movie/3lfsaPPZ1kXX09dPlzU2YQ",
  display_title: "花样年华",
  orig_title: "花樣年華",
  director: ["王家卫", "王家卫"],
  genre: ["drama", "romance"],
  language: ["yue", "wuu", "fr"],
  area: ["HK"],
  year: 2000,
  cover_image_url: "https://neodb.social/m/item/a.jpeg",
  actor: ["梁朝伟", "张曼玉", "潘迪华", "萧炳林"],
};
const SEASON = {
  type: "TVSeason",
  uuid: "42N53wQGga6MEgtJ45Ur57",
  url: "/tv/season/42N53wQGga6MEgtJ45Ur57",
  display_title: "地球脉动2 (地球脉动 第二季)",
  orig_title: "Planet Earth",
  director: ["A", "B", "C", "D"],
  playwright: ["James Brickell", "Tom Hugh-Jones"],
  genre: ["documentary"],
  language: ["en"],
  release_date: "2016-11-06",
};
const FRIEREN = {
  id: 400602,
  type: 2,
  name: "葬送のフリーレン",
  name_cn: "葬送的芙莉莲",
  date: "2023-09-29",
  meta_tags: ["TV", "日本"],
  images: { large: "https://lain.bgm.tv/pic/cover/l/a.jpg" },
  infobox: [
    { key: "导演", value: "斎藤圭一郎" },
    { key: "动画制作", value: "MADHOUSE" },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const redirect = (location: string) =>
  new Response(null, { status: 302, headers: { Location: location } });

describe("NeoDB records", () => {
  it("reads a film", () => {
    expect(readNeodbWork(FILM)).toEqual({
      source: "NEODB",
      id: "3lfsaPPZ1kXX09dPlzU2YQ",
      url: "https://neodb.social/movie/3lfsaPPZ1kXX09dPlzU2YQ",
      type: "FILM",
      title: "花样年华",
      originalTitle: "花樣年華",
      originalLanguage: "yue",
      creator: "王家卫",
      year: 2000,
      facts: { country: "中国香港", cast: "梁朝伟 / 张曼玉 / 潘迪华" },
      coverUrl: "https://neodb.social/m/item/a.jpeg",
    });
  });

  describe("books", () => {
    const BOOK = {
      type: "Edition",
      uuid: "4efLUTHXxl1TFRzDpYbg3w",
      url: "/book/4efLUTHXxl1TFRzDpYbg3w",
      display_title: "雪国",
      orig_title: "雪国 [Yukiguni]",
      author: ["[日]川端康成著"],
      translator: ["叶渭渠", "唐月梅"],
      language: ["zh"],
      pub_year: 2013,
      pub_house: "南海出版公司",
      tags: ["小说", "日本文学"],
      pages: 208,
      cover_image_url: "https://neodb.social/m/book/a.jpg",
    };

    it("reads a book and leaves the year of the edition out of its year", () => {
      expect(readNeodbWork(BOOK)).toEqual({
        source: "NEODB",
        id: BOOK.uuid,
        url: "https://neodb.social/book/4efLUTHXxl1TFRzDpYbg3w",
        type: "BOOK",
        title: "雪国",
        originalTitle: null,
        originalLanguage: null,
        creator: "川端康成",
        year: null,
        edition: "2013 · 南海出版公司 · 叶渭渠、唐月梅 译",
        facts: { country: "日本", pages: "208" },
        coverUrl: "https://neodb.social/m/book/a.jpg",
      });
    });

    it.each([
      ["ノルウェイの森", [], [], "ja"],
      ["人間失格", ["[日] 太宰治"], [], "ja"],
      ["The Kite Runner", ["[美] 卡勒德·胡赛尼"], [], "en"],
      ["The Catcher in the Rye", ["J·D·塞林格"], ["美国文学"], "en"],
      ["Cien años de soledad", ["[哥伦比亚] 加西亚·马尔克斯"], [], "es"],
      ["L'Étranger", ["（法）加缪"], [], "fr"],
      ["The Lord of the Rings", ["托尔金"], ["奇幻"], "en"],
      ["Война и мир", ["托尔斯泰"], [], "ru"],
      ["Momo", ["米切尔·恩德"], [], null],
    ])("finds the language of %s", (orig_title, author, tags, language) => {
      const record = { ...BOOK, display_title: "书", orig_title, author, tags };
      expect(readNeodbWork(record)).toMatchObject({
        originalTitle: orig_title,
        originalLanguage: language,
      });
    });

    it.each([
      ["百年孤独（50周年纪念版）", "百年孤独"],
      ["简·爱（“一本好书”节目指定版本）(果麦经典)", "简·爱"],
      ["（无题）", "（无题）"],
    ])("reads the title of %s", (display_title, title) => {
      expect(readNeodbWork({ ...BOOK, display_title })?.title).toBe(title);
    });

    it.each([
      [["[英] 阿加莎·克里斯蒂"], ["推理"], "英国"],
      [["（苏联）布尔加科夫"], [], "俄罗斯"],
      [["白先勇"], ["台湾文学"], "中国台湾"],
      [["余华"], ["中国文学", "小说"], "中国"],
      [["佚名"], [], ""],
    ])("finds the country of %s", (author, tags, country) => {
      const work = readNeodbWork({ ...BOOK, author, tags });
      expect(work?.facts?.country).toBe(country);
    });

    it("cleans the names of the authors", () => {
      const author = ["（繪）岡本義朗", "[英] 阿加莎·克里斯蒂 著", "余华"];
      expect(readNeodbWork({ ...BOOK, author })?.creator).toBe(
        "岡本義朗 / 阿加莎·克里斯蒂 / 余华",
      );
    });
  });

  it("names the countries of a film in Chinese, the main one first", () => {
    const countryOf = (area: string[]) =>
      readNeodbWork({ ...FILM, area })?.facts?.country;
    expect(countryOf(["TW", "FR"])).toBe("中国台湾 / 法国");
    expect(countryOf(["KR"])).toBe("韩国");
    expect(countryOf(["苏联"])).toBe("苏联");
    expect(countryOf([])).toBe("");
  });

  it("reads a season without the series title and the episode directors", () => {
    expect(readNeodbWork(SEASON)).toMatchObject({
      type: "DOCUMENTARY",
      title: "地球脉动2",
      creator: "James Brickell",
      year: 2016,
    });
  });

  it.each([
    [["ja"], "ANIME"],
    [["cmn"], "ANIME"],
    [["en"], "FILM"],
  ])("files animation in %s as %s", (language, type) => {
    expect(
      readNeodbWork({ ...FILM, genre: ["animation"], language })?.type,
    ).toBe(type);
  });

  it("refuses other records and an address outside the source", () => {
    expect(readNeodbWork({ ...FILM, type: "Album" })).toBeNull();
    expect(readNeodbWork({ ...FILM, url: "//evil.example/a" })).toBeNull();
    expect(readNeodbWork({ ...FILM, display_title: "" })).toBeNull();
    expect(readNeodbWork(null)).toBeNull();
  });

  it("leaves out what the source does not know", () => {
    const { type, uuid, url, display_title } = FILM;
    expect(readNeodbWork({ type, uuid, url, display_title })).toMatchObject({
      originalTitle: null,
      originalLanguage: null,
      creator: null,
      year: null,
      coverUrl: null,
    });
  });
});

const STAR_RAIL = {
  id: 360097,
  type: 4,
  name: "崩坏：星穹铁道",
  name_cn: "崩坏：星穹铁道",
  date: "2023-04-26",
  platform: "游戏",
  meta_tags: ["RPG", "PC"],
  images: { large: "https://lain.bgm.tv/pic/cover/l/b.jpg" },
  infobox: [
    { key: "平台", value: [{ v: "PC" }, { v: "iOS" }] },
    { key: "开发", value: "米哈游" },
    { key: "发行", value: "米哈游" },
  ],
};

const AUTOMATIC = {
  kind: "song",
  trackId: 1444899623,
  trackName: "Automatic",
  artistName: "宇多田光",
  collectionName: "Automatic / Time Will Tell - Single",
  releaseDate: "1998-12-09T08:00:00Z",
  trackTimeMillis: 312_067,
  trackViewUrl:
    "https://music.apple.com/hk/album/automatic/1444899395?i=1444899623&uo=4",
  artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg",
  previewUrl: "https://audio-ssl.itunes.apple.com/a.m4a",
};

describe("Apple records", () => {
  it("reads a song without its cover and its preview", () => {
    expect(readAppleSongs({ results: [AUTOMATIC] })).toEqual([
      {
        source: "APPLE",
        id: "1444899623",
        url: "https://music.apple.com/hk/album/automatic/1444899395?i=1444899623",
        type: "SONG",
        title: "Automatic",
        originalTitle: null,
        originalLanguage: null,
        creator: "宇多田光",
        year: 1998,
        edition: "Automatic / Time Will Tell - Single",
        facts: { length: "5:12" },
        coverUrl: null,
      },
    ]);
  });

  it.each([
    ["an album", { kind: "album" }],
    ["no id", { trackId: undefined }],
    ["an address elsewhere", { trackViewUrl: "https://evil.example/?i=1" }],
    [
      "an address without a song",
      { trackViewUrl: "https://music.apple.com/hk" },
    ],
    ["a broken address", { trackViewUrl: "javascript:1" }],
  ])("refuses %s", (_name, patch) => {
    expect(readAppleSongs({ results: [{ ...AUTOMATIC, ...patch }] })).toEqual(
      [],
    );
  });

  it.each([
    ["首爱 初恋", "hk"],
    ["宇多田ヒカル", "jp"],
    ["Yesterday Beatles", "us"],
  ])("searches %s in the store %s", (query, store) => {
    const { searchParams } = new URL(appleSearchUrl(query));
    expect([searchParams.get("term"), searchParams.get("country")]).toEqual([
      query,
      store,
    ]);
  });

  /** Answers by store; a store without an entry sells nothing. */
  const stores = (answers: Record<string, object[]>) =>
    vi.fn(async (input: RequestInfo | URL) => {
      const country = new URL(String(input)).searchParams.get("country")!;
      return json({ results: answers[country] ?? [] });
    });
  const asked = (fetcher: ReturnType<typeof stores>) =>
    fetcher.mock.calls.map(([url]) => {
      const { searchParams } = new URL(String(url));
      return `${searchParams.get("country")} ${searchParams.get("id")}`;
    });

  it("takes simplified titles from China and Japanese ones from Japan", async () => {
    const chinese = { ...AUTOMATIC, trackId: 201575679, trackName: "海阔天空" };
    const latin = {
      ...AUTOMATIC,
      trackId: 1428767877,
      trackName: "Hanataba Wo Kimini",
      primaryGenreName: "J-Pop",
    };
    const fetcher = stores({
      cn: [chinese, latin],
      jp: [{ ...latin, trackName: "花束を君に" }],
      us: [{ ...AUTOMATIC, trackId: 1441164805, trackName: "Yesterday" }],
    });
    const found = await lookUpSongs(
      ["201575679", "1428767877", "1441164805", "99999", "x"],
      fetcher,
    );
    expect(
      found.ok && [...found.songs].map(([id, { title }]) => [id, title]),
    ).toEqual([
      ["201575679", "海阔天空"],
      ["1428767877", "花束を君に"],
      ["1441164805", "Yesterday"],
    ]);
    expect(asked(fetcher)).toEqual([
      "cn 201575679,1428767877,1441164805,99999",
      "jp 1428767877",
      "hk 1441164805,99999",
      "jp 1441164805,99999",
      "us 1441164805,99999",
    ]);
  });

  it("describes a classical track, and leaves crossover alone", async () => {
    const track = {
      ...AUTOMATIC,
      trackId: 594180660,
      trackName: "Nocturnes, Op. 9: No. 2 in E-Flat Major",
      artistName: "阿图尔・鲁宾斯坦",
      collectionName: "Chopin: Nocturnes",
      primaryGenreName: "古典",
    };
    const found = await lookUpWork(
      "APPLE",
      "594180660",
      stores({ cn: [track] }),
    );
    expect(found).toMatchObject({
      ok: true,
      work: {
        type: "CLASSICAL",
        title: "Nocturnes, Op. 9: No. 2 in E-Flat Major",
        programme: {
          composer: "肖邦",
          title: "降 E 大调夜曲",
          catalogue: "Op. 9 No. 2",
        },
      },
    });

    const crossover = { ...track, primaryGenreName: "古典跨界" };
    const other = await lookUpWork(
      "APPLE",
      "594180660",
      stores({ cn: [crossover] }),
    );
    expect(other.ok && other.work).toMatchObject({ type: "SONG" });
    expect(other.ok && other.work.programme).toBeUndefined();
  });

  it("asks nothing about an id of another shape", async () => {
    const fetcher = stores({});
    expect(await lookUpWork("APPLE", "1&x=1", fetcher)).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reads 403 as a rate limit", async () => {
    const refused = vi.fn(async () => json({}, 403));
    expect(await lookUpWork("APPLE", "1444899623", refused)).toEqual({
      ok: false,
      reason: "busy",
    });
    expect(refused).toHaveBeenCalledTimes(1);
  });
});

describe("Bangumi records", () => {
  it("reads a game", () => {
    expect(readBangumiWork(STAR_RAIL)).toEqual({
      source: "BANGUMI",
      id: "360097",
      url: "https://bgm.tv/subject/360097",
      type: "GAME",
      title: "崩坏：星穹铁道",
      originalTitle: null,
      originalLanguage: null,
      creator: "米哈游",
      year: 2023,
      coverUrl: "https://lain.bgm.tv/pic/cover/l/b.jpg",
    });
  });

  it.each([
    ["ELDEN RING", "en"],
    ["ゼルダの伝説 ブレス オブ ザ ワイルド", "ja"],
    ["真・三國無双", "ja"],
  ])("tells the language of the game %s", (name, language) => {
    expect(
      readBangumiWork({ ...STAR_RAIL, name, name_cn: "游戏名" }),
    ).toMatchObject({ originalTitle: name, originalLanguage: language });
  });

  it("falls back to the publisher and marks an add-on", () => {
    expect(
      readBangumiWork({
        ...STAR_RAIL,
        platform: "扩展包",
        infobox: [{ key: "发行", value: "任天堂" }],
      }),
    ).toMatchObject({ creator: "任天堂", edition: "扩展包" });
  });

  it("reads an anime", () => {
    expect(readBangumiWork(FRIEREN)).toEqual({
      source: "BANGUMI",
      id: "400602",
      url: "https://bgm.tv/subject/400602",
      type: "ANIME",
      title: "葬送的芙莉莲",
      originalTitle: "葬送のフリーレン",
      originalLanguage: "ja",
      creator: "斎藤圭一郎",
      year: 2023,
      facts: { country: "日本" },
      coverUrl: "https://lain.bgm.tv/pic/cover/l/a.jpg",
    });
  });

  it("reads a work without a Chinese title, and names its studio", () => {
    expect(
      readBangumiWork({
        ...FRIEREN,
        name_cn: "",
        infobox: [{ key: "动画制作", value: [{ v: "MADHOUSE" }] }],
      }),
    ).toMatchObject({
      title: "葬送のフリーレン",
      originalTitle: null,
      creator: "MADHOUSE",
    });
  });

  it("takes the language of a Latin or Chinese name from the country", () => {
    const languageOf = (name: string, place: string) =>
      readBangumiWork({ ...FRIEREN, name, meta_tags: [place] })
        ?.originalLanguage;

    expect(languageOf("SPY×FAMILY", "日本")).toBe("ja");
    expect(languageOf("Zootopia", "美国")).toBe("en");
  });

  it("splits names, drops episode notes, and refuses other subjects", () => {
    expect(
      readBangumiWork({
        ...FRIEREN,
        infobox: [{ key: "导演", value: "木头(MTJJ)、顾杰（1-3）" }],
      })?.creator,
    ).toBe("木头 / 顾杰");
    expect(readBangumiWork({ ...FRIEREN, type: 1 })).toBeNull();
  });
});

describe("lookup in the Worker (ADR-0046)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks by id, names the project, and follows the source's redirect", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(redirect(`/api${SEASON.url}`))
      .mockResolvedValueOnce(json(SEASON));

    const found = await lookUpWork("NEODB", SEASON.uuid, fetcher);
    expect(found).toMatchObject({ ok: true, work: { id: SEASON.uuid } });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `https://neodb.social/api/movie/${SEASON.uuid}`,
      `https://neodb.social/api${SEASON.url}`,
    ]);
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      redirect: "manual",
      headers: { "User-Agent": expect.stringContaining("github.com") },
    });
  });

  it.each([
    "https://evil.example/a",
    "http://neodb.social/api/movie/a",
    "https://neodb.social:8443/a",
  ])("refuses a redirect to %s", async (location) => {
    const fetcher = vi.fn().mockResolvedValue(redirect(location));

    expect(await lookUpWork("NEODB", FILM.uuid, fetcher)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("stops after a few redirects", async () => {
    const fetcher = vi.fn().mockImplementation(async () => redirect("/api/a"));

    await lookUpWork("NEODB", FILM.uuid, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("sends nothing for an id that could change the address", async () => {
    const fetcher = vi.fn();
    for (const id of ["../users/me", "a?b", ""]) {
      expect(await lookUpWork("NEODB", id, fetcher)).toMatchObject({
        reason: "not_found",
      });
      expect(await lookUpWork("BANGUMI", id, fetcher)).toMatchObject({
        reason: "not_found",
      });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    [404, "not_found"],
    [429, "busy"],
    [503, "unavailable"],
  ])("reports status %i as %s", async (status, reason) => {
    const fetcher = vi.fn().mockResolvedValue(json({}, status));
    expect(await lookUpWork("BANGUMI", "1", fetcher)).toEqual({
      ok: false,
      reason,
    });
  });
});

describe("cover download in the Worker (ADR-0046)", () => {
  const COVER = "https://neodb.social/m/item/a.jpeg";
  const image = (size: number, headers: Record<string, string> = {}) =>
    new Response(new Uint8Array(size).fill(7), { headers });

  it("returns the bytes", async () => {
    const bytes = await downloadCover(COVER, async () => image(1000));
    expect(bytes).toHaveLength(1000);
    expect(bytes.every((byte) => byte === 7)).toBe(true);
  });

  it.each(["https://evil.example/a.jpg", "http://127.0.0.1/a.jpg"])(
    "never reads %s, asked for or redirected to",
    async (url) => {
      const fetcher = vi.fn(async () => redirect(url));

      await expect(downloadCover(url, fetcher)).rejects.toThrow("not allowed");
      expect(fetcher).not.toHaveBeenCalled();
      await expect(downloadCover(COVER, fetcher)).rejects.toThrow(
        "not allowed",
      );
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it("refuses a cover that is too large, also under a false length", async () => {
    const declared = { "Content-Length": String(MAX_COVER_BYTES + 1) };
    await expect(
      downloadCover(COVER, async () => image(10, declared)),
    ).rejects.toThrow("too large");
    await expect(
      downloadCover(COVER, async () =>
        image(MAX_COVER_BYTES + 1, { "Content-Length": "10" }),
      ),
    ).rejects.toThrow("too large");
  });

  it("refuses an error page", async () => {
    await expect(
      downloadCover(COVER, async () => json({}, 404)),
    ).rejects.toThrow("404");
  });
});

describe("search in the browser (ADR-0046)", () => {
  const answers = (table: Record<string, () => Response>) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const answer = table[new URL(url).host];
        if (!answer) throw new TypeError("Failed to fetch");
        return answer();
      }),
    );
  const signal = new AbortController().signal;
  const anime = { ...FILM, genre: ["animation"], language: ["ja"] };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks NeoDB for films and never Bangumi", async () => {
    answers({ "neodb.social": () => json({ data: [FILM, { type: "X" }] }) });

    const result = await searchWorks("SCREEN", "花样 & 年华", signal);
    expect(result).toMatchObject({ ok: true, source: "NEODB" });
    expect(result.ok && result.works).toHaveLength(1);
    expect(vi.mocked(fetch).mock.calls[0][0]).toContain(
      "query=%E8%8A%B1%E6%A0%B7+%26+%E5%B9%B4%E5%8D%8E",
    );
  });

  it("asks Apple for songs", async () => {
    answers({ "itunes.apple.com": () => json({ results: [AUTOMATIC] }) });
    expect(await searchWorks("SONG", "Automatic", signal)).toMatchObject({
      ok: true,
      source: "APPLE",
      works: [{ type: "SONG" }],
    });
  });

  it("asks NeoDB for books", async () => {
    answers({ "neodb.social": () => json({ data: [] }) });
    expect(await searchWorks("BOOK", "雪国", signal)).toEqual({
      ok: true,
      source: "NEODB",
      works: [],
    });
    expect(vi.mocked(fetch).mock.calls[0][0]).toContain("category=book");
  });

  it("asks Bangumi for anime and falls back to anime on NeoDB", async () => {
    answers({ "api.bgm.tv": () => json({ data: [FRIEREN] }) });
    expect(await searchWorks("ANIME", "芙莉莲", signal)).toMatchObject({
      source: "BANGUMI",
    });

    for (const bangumi of [() => json({}, 500), () => json({ data: [] })]) {
      answers({
        "api.bgm.tv": bangumi,
        "neodb.social": () => json({ data: [FILM, anime] }),
      });
      const result = await searchWorks("ANIME", "芙莉莲", signal);
      expect(result).toMatchObject({ ok: true, source: "NEODB" });
      expect(result.ok && result.works.map(({ type }) => type)).toEqual([
        "ANIME",
      ]);
    }
  });

  it("asks Bangumi for games and falls back to games on NeoDB", async () => {
    answers({ "api.bgm.tv": () => json({ data: [STAR_RAIL] }) });
    expect(await searchWorks("GAME", "星穹铁道", signal)).toMatchObject({
      source: "BANGUMI",
      works: [{ type: "GAME" }],
    });
    expect(
      JSON.parse(String(vi.mocked(fetch).mock.lastCall![1]!.body)).filter,
    ).toEqual({ type: [4] });

    const game = {
      type: "Game",
      uuid: "20FxvVRlkkHZKWugWfQWTK",
      url: "/game/20FxvVRlkkHZKWugWfQWTK",
      display_title: "艾尔登法环 Elden Ring",
      developer: ["FromSoftware, Inc."],
      release_year: 2022,
    };
    answers({
      "api.bgm.tv": () => json({ data: [] }),
      "neodb.social": () => json({ data: [game] }),
    });
    const result = await searchWorks("GAME", "艾尔登法环", signal);
    expect(result.ok && result.works).toMatchObject([
      { type: "GAME", creator: "FromSoftware, Inc.", year: 2022 },
    ]);
    expect(vi.mocked(fetch).mock.lastCall![0]).toContain("category=game");
  });

  it("reports a rate limit, a lost connection, and a stopped search", async () => {
    answers({ "neodb.social": () => json({}, 429) });
    expect(await searchWorks("SCREEN", "a", signal)).toMatchObject({
      reason: "busy",
    });

    answers({});
    expect(await searchWorks("ANIME", "a", signal)).toEqual({
      ok: false,
      source: "BANGUMI",
      reason: "unavailable",
    });

    await expect(
      searchWorks("SCREEN", "a", AbortSignal.abort()),
    ).rejects.toThrow();
  });
});
