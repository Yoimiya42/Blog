import {
  asLine,
  asLines,
  languageOfScript,
  toCreditLine,
  type Raw,
} from "./read";
import type { Work } from "./types";

/**
 * NeoDB records the edition, translated or not, and never the country of the
 * author or the language of the original. Both show in the name, `[日]川端康成`,
 * or in a reader's tag such as `日本文学`. The owner checks the result.
 */
const COUNTRIES: [country: string, short: string, language: string][] = [
  ["中国台湾", "台", "zh-Hant"],
  ["中国香港", "港", "zh-Hant"],
  ["中国", "中", "zh-Hans"],
  ["美国", "美", "en"],
  ["英国", "英", "en"],
  ["爱尔兰", "爱", "en"],
  ["加拿大", "加", "en"],
  ["澳大利亚", "澳", "en"],
  ["日本", "日", "ja"],
  ["韩国", "韩", "ko"],
  ["法国", "法", "fr"],
  ["德国", "德", "de"],
  ["奥地利", "奥", "de"],
  ["意大利", "意", "it"],
  ["西班牙", "西", "es"],
  ["哥伦比亚", "哥", "es"],
  ["阿根廷", "阿根廷", "es"],
  ["智利", "智", "es"],
  ["秘鲁", "秘", "es"],
  ["墨西哥", "墨", "es"],
  ["乌拉圭", "乌", "es"],
  ["葡萄牙", "葡", "pt"],
  ["巴西", "巴", "pt"],
  ["俄罗斯", "俄", "ru"],
  ["瑞典", "瑞典", "sv"],
  ["丹麦", "丹", "da"],
  ["挪威", "挪", "no"],
  ["芬兰", "芬", "fi"],
  ["荷兰", "荷", "nl"],
  ["波兰", "波", "pl"],
  ["捷克", "捷", "cs"],
  ["匈牙利", "匈", "hu"],
  ["土耳其", "土", "tr"],
  ["伊朗", "伊", "fa"],
  ["以色列", "以", "he"],
  ["印度", "印", "hi"],
];
/** Other names that records use. */
const COUNTRY_ALIASES: Record<string, string> = {
  俄国: "俄罗斯",
  苏联: "俄罗斯",
  台湾: "中国台湾",
  香港: "中国香港",
};

type Country = (typeof COUNTRIES)[number];

function findCountry(authors: string[], tags: string[]): Country | undefined {
  const [, prefix = ""] =
    /^[[(（【〔]([^\])）】〕]+)/u.exec(authors[0] ?? "") ?? [];
  const named = COUNTRY_ALIASES[prefix] ?? prefix;
  const byAuthor = COUNTRIES.find(
    ([country, short]) => named === country || named === short,
  );
  if (byAuthor) return byAuthor;

  // "日本文学" speaks of the book; "日本" alone may be where it is set, but
  // readers mostly mean the author.
  return COUNTRIES.find(([country]) => {
    const names = [
      country,
      ...Object.keys(COUNTRY_ALIASES).filter(
        (alias) => COUNTRY_ALIASES[alias] === country,
      ),
    ];
    return names.some((name) =>
      tags.some((tag) => tag === `${name}文学` || tag === name),
    );
  });
}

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
  country: Country | undefined,
): string | null {
  const byScript = languageOfScript(original);
  if (byScript) return byScript;
  if (/\p{Script=Cyrillic}/u.test(original)) return "ru";
  if (country) return country[2];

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
  const country = findCountry(authors, asLines(raw.tags));
  const translators = asLines(raw.translator).map(toAuthor);

  return {
    ...origin,
    type: "BOOK",
    title,
    originalTitle: hasOriginal ? original : null,
    originalLanguage: hasOriginal
      ? readOriginalLanguage(original, country)
      : null,
    creator: toCreditLine(authors.map(toAuthor)),
    facts: {
      country: country?.[0] ?? "",
      pages: /^[1-9]\d{0,4}$/.test(String(raw.pages)) ? String(raw.pages) : "",
    },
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
