import {
  asLine,
  asLines,
  asList,
  asRecord,
  asYear,
  languageOfScript,
  toCreditLine,
  type Raw,
} from "./read";
import type { Work } from "./types";

const API = "https://api.bgm.tv/v0";
const ID = /^[1-9]\d{0,9}$/;
/** Bangumi's numbers for the kinds of work read here. */
const KINDS = { ANIME: 2, GAME: 4 } as const;

export type BangumiKind = keyof typeof KINDS;

const RESULT_LIMIT = 20;

export const BANGUMI_SEARCH_URL = `${API}/search/subjects?limit=${RESULT_LIMIT}`;

export function bangumiSearchRequest(
  query: string,
  kind: BangumiKind,
): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keyword: query, filter: { type: [KINDS[kind]] } }),
  };
}

export function bangumiWorkUrl(id: string): string | null {
  return ID.test(id) ? `${API}/subjects/${id}` : null;
}

/** Who made it: the first of these that a record has. */
const CREDITS: Record<BangumiKind, string[]> = {
  ANIME: ["导演", "动画制作"],
  GAME: ["开发", "开发商", "发行"],
};

/** An infobox value is one text or a list of `{ v }`. */
function readInfo(raw: Raw, key: string): string[] {
  const entry = asList(raw.infobox)
    .map(asRecord)
    .find((info) => info.key === key);
  const values = Array.isArray(entry?.value)
    ? entry.value.map((value) => asLine(asRecord(value).v))
    : [asLine(entry?.value)];

  return values
    .flatMap((value) => value.split("、"))
    .map((name) => name.replace(/\s*[(（][^()（）]*[)）]\s*$/, "").trim())
    .filter((name) => name !== "");
}

/** Bangumi tags an anime with its country among other things. */
const findPlace = (tags: string[]) =>
  tags.find((tag) => ["日本", "中国", "韩国", "美国", "法国"].includes(tag)) ??
  "";

/** Bangumi names no country for a game, so the letters decide. */
function readGameLanguage(name: string): string {
  return languageOfScript(name) ?? (/\p{Script=Han}/u.test(name) ? "ja" : "en");
}

function readLanguage(name: string, places: string[]): string {
  const byScript = languageOfScript(name);
  if (byScript) return byScript;
  if (places.includes("日本")) return "ja";
  if (places.includes("中国")) return "zh-Hans";
  if (places.includes("韩国")) return "ko";
  if (places.includes("美国") || places.includes("欧美")) return "en";
  return "ja";
}

/** Null for a record of another kind, such as a book. */
export function readBangumiWork(value: unknown): Work | null {
  const raw = asRecord(value);
  const id = String(raw.id ?? "");
  const name = asLine(raw.name);
  const title = asLine(raw.name_cn) || name;
  const kind = (Object.keys(KINDS) as BangumiKind[]).find(
    (known) => KINDS[known] === raw.type,
  );
  if (!kind || !ID.test(id) || title === "") return null;

  const hasOriginal = name !== "" && name !== title;

  return {
    source: "BANGUMI",
    id,
    url: `https://bgm.tv/subject/${id}`,
    type: kind,
    title,
    originalTitle: hasOriginal ? name : null,
    originalLanguage: hasOriginal
      ? kind === "GAME"
        ? readGameLanguage(name)
        : readLanguage(name, asLines(raw.meta_tags))
      : null,
    creator: toCreditLine(
      CREDITS[kind]
        .map((key) => readInfo(raw, key))
        .find((names) => names.length > 0) ?? [],
    ),
    year: asYear(raw.date),
    ...(kind === "ANIME"
      ? { facts: { country: findPlace(asLines(raw.meta_tags)) } }
      : {}),
    // An add-on stands beside its game in the results.
    ...(kind === "GAME" && raw.platform === "扩展包"
      ? { edition: "扩展包" }
      : {}),
    coverUrl: asLine(asRecord(raw.images).large) || null,
  };
}

export function readBangumiResults(value: unknown): Work[] {
  return asList(asRecord(value).data).flatMap(
    (entry) => readBangumiWork(entry) ?? [],
  );
}
