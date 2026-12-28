import {
  asLine,
  asLines,
  languageOfScript,
  toCreditLine,
  type Raw,
} from "./read";
import type { Work } from "./types";

/**
 * NeoDB records the edition, translated or not, and never the language of the
 * original. The country of the author stands in for it: `[日]川端康成`, or a
 * reader's tag such as `日本文学`. The owner checks the result.
 */
const COUNTRY_LANGUAGES: [names: string[], language: string][] = [
  [
    [
      "美国",
      "英国",
      "爱尔兰",
      "加拿大",
      "澳大利亚",
      "美",
      "英",
      "爱尔兰",
      "加",
      "澳",
    ],
    "en",
  ],
  [["日本", "日"], "ja"],
  [["韩国", "韩"], "ko"],
  [["法国", "法"], "fr"],
  [["德国", "奥地利", "德", "奥"], "de"],
  [["意大利", "意"], "it"],
  [["西班牙", "哥伦比亚", "阿根廷", "智利", "秘鲁", "墨西哥", "乌拉圭"], "es"],
  [["葡萄牙", "巴西"], "pt"],
  [["俄罗斯", "俄国", "苏联", "俄"], "ru"],
  [["瑞典"], "sv"],
  [["丹麦"], "da"],
  [["挪威"], "no"],
  [["芬兰"], "fi"],
  [["荷兰"], "nl"],
  [["波兰"], "pl"],
  [["捷克"], "cs"],
  [["匈牙利", "匈"], "hu"],
  [["土耳其"], "tr"],
  [["伊朗"], "fa"],
  [["以色列"], "he"],
  [["印度"], "hi"],
];

const BRACKETED = String.raw`(?:\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]|【[^【】]*】|〔[^〔〕]*〕)`;
const LEADING = new RegExp(`^${BRACKETED}\\s*`, "u");
const TRAILING = new RegExp(`\\s*${BRACKETED}$`, "u");

/** Drops every bracket at one end, unless nothing would be left. */
function strip(text: string, bracket: RegExp): string {
  for (let rest = text; ;) {
    const next = rest.replace(bracket, "");
    if (next === rest || next === "") return rest;
    rest = next;
  }
}

/** `[日]川端康成著` as `川端康成`. */
function toAuthor(name: string): string {
  return strip(strip(name, LEADING), TRAILING).replace(/(?<=..)\s*著$/u, "");
}

function readOriginalLanguage(
  original: string,
  authors: string[],
  tags: string[],
): string | null {
  const byScript = languageOfScript(original);
  if (byScript) return byScript;
  if (/\p{Script=Cyrillic}/u.test(original)) return "ru";

  const [, prefix = ""] =
    /^[[(（【〔]([^\])）】〕]+)/u.exec(authors[0] ?? "") ?? [];
  const byAuthor = COUNTRY_LANGUAGES.find(([names]) => names.includes(prefix));
  if (byAuthor) return byAuthor[1];

  const byTag = COUNTRY_LANGUAGES.find(([names]) =>
    names.some(
      (name) =>
        name.length > 1 &&
        tags.some((tag) => tag === name || tag === `${name}文学`),
    ),
  );
  if (byTag) return byTag[1];

  return /\b(?:the|of|and|a|in|to)\b/i.test(original) ? "en" : null;
}

/** An edition is taken as the book itself: a reader finishes a book. */
export function readNeodbBook(
  raw: Raw,
  origin: Pick<Work, "source" | "id" | "url">,
): Work | null {
  // Shops add praise to a title: `百年孤独（50周年纪念版）`.
  const title = strip(asLine(raw.display_title) || asLine(raw.title), TRAILING);
  if (title === "") return null;

  const authors = asLines(raw.author);
  // A romanised form follows some titles: `雪国 [Yukiguni]`.
  const original = strip(asLine(raw.orig_title), TRAILING);
  const hasOriginal = original !== "" && original !== title;
  const translators = asLines(raw.translator).map(toAuthor);

  return {
    ...origin,
    type: "BOOK",
    title,
    originalTitle: hasOriginal ? original : null,
    originalLanguage: hasOriginal
      ? readOriginalLanguage(original, authors, asLines(raw.tags))
      : null,
    creator: toCreditLine(authors.map(toAuthor)),
    // The record has the year of the edition: 2013 for a novel of 1948.
    year: null,
    edition: [
      typeof raw.pub_year === "number" ? String(raw.pub_year) : "",
      asLine(raw.pub_house),
      translators.length > 0 ? `${translators.slice(0, 2).join("、")} 译` : "",
    ]
      .filter((part) => part !== "")
      .join(" · "),
    coverUrl: asLine(raw.cover_image_url) || null,
  };
}
