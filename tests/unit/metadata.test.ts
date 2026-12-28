import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadCover, lookUpWork, searchWorks } from "@/lib/metadata";
import { MAX_COVER_BYTES } from "@/lib/metadata/cover";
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
      coverUrl: "https://neodb.social/m/item/a.jpeg",
    });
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
    expect(readNeodbWork({ ...FILM, type: "Edition" })).toBeNull();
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

describe("Bangumi records", () => {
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
