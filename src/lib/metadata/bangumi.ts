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
/** Bangumi's number for anime among books, music, and games. */
const ANIME = 2;
const RESULT_LIMIT = 20;

export const BANGUMI_SEARCH_URL = `${API}/search/subjects?limit=${RESULT_LIMIT}`;

export function bangumiSearchRequest(query: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keyword: query, filter: { type: [ANIME] } }),
  };
}

export function bangumiWorkUrl(id: string): string | null {
  return ID.test(id) ? `${API}/subjects/${id}` : null;
}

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

function readLanguage(name: string, places: string[]): string {
  const byScript = languageOfScript(name);
  if (byScript) return byScript;
  if (places.includes("日本")) return "ja";
  if (places.includes("中国")) return "zh-Hans";
  if (places.includes("韩国")) return "ko";
  if (places.includes("美国") || places.includes("欧美")) return "en";
  return "ja";
}

/** Null for a record that is not an anime. */
export function readBangumiWork(value: unknown): Work | null {
  const raw = asRecord(value);
  const id = String(raw.id ?? "");
  const name = asLine(raw.name);
  const title = asLine(raw.name_cn) || name;
  if (raw.type !== ANIME || !ID.test(id) || title === "") return null;

  const directors = readInfo(raw, "导演");
  const hasOriginal = name !== "" && name !== title;

  return {
    source: "BANGUMI",
    id,
    url: `https://bgm.tv/subject/${id}`,
    type: "ANIME",
    title,
    originalTitle: hasOriginal ? name : null,
    originalLanguage: hasOriginal
      ? readLanguage(name, asLines(raw.meta_tags))
      : null,
    creator: toCreditLine(
      directors.length > 0 ? directors : readInfo(raw, "动画制作"),
    ),
    year: asYear(raw.date),
    coverUrl: asLine(asRecord(raw.images).large) || null,
  };
}

export function readBangumiResults(value: unknown): Work[] {
  return asList(asRecord(value).data).flatMap(
    (entry) => readBangumiWork(entry) ?? [],
  );
}
