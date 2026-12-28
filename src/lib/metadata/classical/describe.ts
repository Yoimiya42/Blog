import { FORMS, MOVEMENTS } from "./forms";
import {
  ALIASES,
  composers,
  famousWorks,
  PIECES,
  RELATIVES,
  type Composer,
  type FamousWork,
} from "./vocabulary";

/** What a concert programme prints about a work. Blank for an unknown value. */
export interface Programme {
  composer: string;
  country: string;
  /** The Chinese name of the work. */
  title: string;
  nickname: string;
  /** Every known number, such as `Op. 27 No. 2`. */
  catalogue: string;
  /** The part of the work that is played. */
  movement: string;
  year: number | null;
}

/** Without accents and case, so `Dvořák` equals `Dvorak`. */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const firstMatch = <T extends [RegExp, ...unknown[]]>(
  table: readonly T[],
  text: string,
) => table.find(([pattern]) => pattern.test(text));

const DIGITS = "零一二三四五六七八九";
/** 14 as 十四. Above 99 digit by digit: no series is that long but Haydn's. */
function toChineseNumber(value: number): string {
  const ones = value % 10 === 0 ? "" : DIGITS[value % 10];
  if (value < 10) return DIGITS[value];
  if (value < 20) return `十${ones}`;
  if (value < 100) return `${DIGITS[Math.floor(value / 10)]}十${ones}`;
  if (value < 110 && ones) return `一百零${ones}`;
  return value === 100
    ? "一百"
    : [...String(value)].map((digit) => DIGITS[Number(digit)]).join("");
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10 };
function fromRoman(text: string): number {
  return [...text].reduce((sum, letter, index, all) => {
    const value = ROMAN[letter];
    return sum + (value < (ROMAN[all[index + 1]] ?? 0) ? -value : value);
  }, 0);
}

// ---- composer ----

const SPELLINGS = composers
  .flatMap((composer) =>
    composer.spellings.map((name) => ({
      composer,
      length: name.length,
      pattern: new RegExp(
        `(^|[^\\p{L}])${escape(fold(name))}($|[^\\p{L}])`,
        "u",
      ),
    })),
  )
  // "Clara Schumann" must not become Robert.
  .sort((one, other) => other.length - one.length);

function composerIn(text: string): Composer | undefined {
  const known = fold(text.replace(RELATIVES, ""));
  return SPELLINGS.find(({ pattern }) => pattern.test(known))?.composer;
}
const composerNamed = (name: string) =>
  composers.find((composer) => composer.name === name);

const wordsOf = (text: string) =>
  new Set(fold(text).match(/[a-z]{4,}|\d+/g) ?? []);

/**
 * An album such as "Schoenberg: Violin Concerto - Sibelius: Violin Concerto,
 * Op. 47" names two. The part that shares most words with the track wins.
 */
function findComposer(
  title: string,
  album: string,
  artist: string,
): Composer | undefined {
  const inTitle = composerIn(title.split(":")[0]);
  if (inTitle) return inTitle;

  const wanted = wordsOf(title);
  const [best] = album
    .split(/ [-–/|] |; | & /)
    .flatMap((part) => {
      const composer = composerIn(part);
      const shared = [...wordsOf(part)].filter((word) => wanted.has(word));
      return composer ? [{ composer, shared: shared.length }] : [];
    })
    .sort((one, other) => other.shared - one.shared);

  return best?.composer ?? composerIn(album) ?? composerIn(artist);
}

// ---- catalogue numbers ----

/** A single letter, such as "K.", counts only for its own composer. */
const CATALOGUES: Record<string, RegExp> = {
  BWV: /\bBWV\.? ?(\d+[a-z]?)/i,
  HWV: /\bHWV\.? ?(\d+[a-z]?)/i,
  RV: /\bRV\.? ?(\d+[a-z]?)/i,
  WAB: /\bWAB\.? ?(\d+)/i,
  TrV: /\bTrV\.? ?(\d+[a-z]?)/i,
  FP: /\bFP\.? ?(\d+)/i,
  TWV: /\bTWV\.? ?([\d:a-zA-Z]+)/i,
  RCT: /\bRCT\.? ?(\d+)/i,
  WWV: /\bWWV\.? ?(\d+)/i,
  TH: /\bTH\.? ?(\d+)/i,
  SV: /\bSV\.? ?(\d+)/i,
  JW: /\bJW ?([\d/IVX]+)/i,
  FWV: /\bFWV\.? ?(\d+)/i,
  "K.": /\bK(?:V|k)?\.? ?(\d+[a-z]?)/,
  "Hob.": /\bHob\.? ?([IVX]+[a-z]?: ?[A-Za-z]?\d+)/i,
  "D.": /\bD\.? ?(\d+[A-Za-z]?)\b/,
  "S.": /\bS\.? ?(\d+[a-z]?)/,
  "L.": /\bL\.? ?(\d+)/,
  "M.": /\bM\.? ?(\d+)/,
  "Z.": /\bZ\.? ?(\d+[a-z]?)/,
  "P.": /\bP\.? ?(\d+)/,
  "Sz.": /\bSz\.? ?(\d+)/i,
  "B.": /\bB\.? ?(\d+)/,
  "G.": /\bG\.? ?(\d+)/,
  "H.": /\bH\.? ?(\d+)/,
  "J.": /\bJ\.? ?(\d+)/,
  "Wq.": /\bWq\.? ?(\d+)/i,
};

/** The numbers in a track name, and the place inside a cycle. */
function readNumbers(title: string, composer?: Composer) {
  const codes: string[] = [];
  const letters = composer?.catalogue;
  const own = letters && CATALOGUES[letters].exec(title);
  if (own) codes.push(`${letters} ${own[1].replace(/: /, ":")}`);
  const withoutOpus = /\bWoO\.? ?(\d+)/i.exec(title);
  if (withoutOpus) codes.push(`WoO ${withoutOpus[1]}`);
  const opus =
    /\bOp(?:us)?\.? ?(posth\.?|\d+[a-z]?)(?:[,:]? ?(?:No|Nr)\.? ?(\d+))?/i.exec(
      title,
    );
  if (opus) codes.push(`Op. ${opus[1]}${opus[2] ? ` No. ${opus[2]}` : ""}`);
  // "Winterreise, D. 911: No. 1, Gute Nacht" counts inside the cycle.
  const inside =
    !opus?.[2] && codes.length > 0
      ? /(?:\d[a-z]?)[,:] ?No\.? ?(\d+)/i.exec(title)
      : null;

  return { codes, inside: inside ? Number(inside[1]) : null };
}

const seriesNumber = (title: string) =>
  Number(/\b(?:No|Nr)\.? ?(\d+)/i.exec(title)?.[1]) || null;

// ---- famous works ----

const hasDigit = (work: FamousWork) => /\d/.test(work.number);

function findFamous(
  composer: Composer,
  codes: string[],
  title: string,
): FamousWork | undefined {
  const wanted = new Set(codes.map(fold));
  const symphony = /symphon|sinfonie/i.test(title) && seriesNumber(title);
  if (symphony) wanted.add(`sym ${symphony}`);
  const own = famousWorks.filter((work) => work.composer === composer.name);

  return (
    own.find((work) => wanted.has(fold(work.number))) ??
    // "Op. 15 No. 7" belongs to the set "Op. 15", but not the other way round.
    own.find(
      (work) =>
        !/ No\. /.test(work.number) &&
        codes.some((code) => code.startsWith(`${work.number} No. `)),
    ) ??
    own.find(
      (work) => !hasDigit(work) && fold(title).includes(fold(work.number)),
    )
  );
}

/** A famous work by the name everyone uses for it. */
function findByAlias(title: string): FamousWork | undefined {
  const alias = ALIASES.find(([pattern]) => pattern.test(title));
  return (
    alias &&
    famousWorks.find(
      (work) => work.composer === alias[1] && work.number === alias[2],
    )
  );
}

/** Catalogues that belong to one composer. The short letters come last. */
const OWNED: [letters: string, composer: string][] = [
  ...["BWV", "HWV", "RV", "Hob.", "WAB", "TWV", "WWV", "TrV", "FP", "Sz."].map(
    (letters): [string, string] => [
      letters,
      composers.find(({ catalogue }) => catalogue === letters)!.name,
    ],
  ),
  // Scarlatti has a K. as well; Mozart's is meant far more often.
  ["K.", "莫扎特"],
  ["D.", "舒伯特"],
];

/** Compilations name no composer. A catalogue or a famous work still does. */
function composerOfWork(title: string): Composer | undefined {
  const owner = OWNED.find(([letters]) => CATALOGUES[letters].test(title));
  if (owner) return composerNamed(owner[1]);

  const byAlias = findByAlias(title);
  if (byAlias) return composerNamed(byAlias.composer);

  const codes = readNumbers(title).codes.map(fold);
  const form = firstMatch(FORMS, title.split(":")[0])?.[1];
  const names = new Set(
    famousWorks
      .filter((work) =>
        hasDigit(work)
          ? codes.includes(fold(work.number)) &&
            form !== undefined &&
            work.title.includes(form)
          : fold(title).includes(fold(work.number)),
      )
      .map((work) => work.composer),
  );
  return names.size === 1 ? composerNamed([...names][0]) : undefined;
}

// ---- the part that is played ----

const pieceIn = (text: string) =>
  Object.entries(PIECES).find(([original]) =>
    fold(text).includes(fold(original)),
  )?.[1];

/** "I. Adagio sostenuto" as 第一乐章，持续的柔板 Adagio sostenuto. */
function describeMovement(rest: string, part: string): string {
  const match = /^(?:([IVX]+)\.? +)?(.*)$/.exec(rest);
  if (!match) return "";
  const [, numeral, name] = match;
  const plain = name
    .replace(/^(No\. ?\d+,? *)/i, "")
    .replace(/\s*\((live|remastered.*?)\)$/i, "")
    .trim();
  const order = numeral
    ? `第${toChineseNumber(fromRoman(numeral))}${part}`
    : "";

  // Two tempos in one movement: "Adagio - Moderato".
  const [first, second] = plain.split(/\s[-–—]\s/);
  const tempos = second
    ? [first, second].map((tempo) => firstMatch(MOVEMENTS, tempo)?.[1])
    : [];
  const chinese =
    pieceIn(plain) ??
    (tempos.length === 2 && tempos.every(Boolean)
      ? tempos.join("转")
      : firstMatch(MOVEMENTS, plain)?.[1]);
  // "in E-Flat Major" only repeats the title.
  const original = /^in [A-G]/i.test(plain) ? "" : plain;

  return [order, [chinese, original].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join("，");
}

/** "No. 7, Träumerei" is a piece of a set. Null for anything else. */
function describePiece(rest: string): string | null {
  const match = /^No\. ?(\d+)(?:[,.] *(.*))?/i.exec(rest);
  if (!match) return null;
  // "No. 2 in E-Flat Major" only repeats the number.
  return match[2]
    ? `第${toChineseNumber(Number(match[1]))}首，${describeMovement(match[2], "乐章")}`
    : "";
}

// ---- all together ----

/**
 * Turns the track name of a store into what a programme prints (FR-LIFE-16).
 * It asks nobody: the names come from the track and a vocabulary. Null when no
 * composer is recognised.
 */
export function describeClassical({
  title,
  album = "",
  artist = "",
}: {
  title: string;
  album?: string;
  artist?: string;
}): Programme | null {
  const composer = findComposer(title, album, artist) ?? composerOfWork(title);
  if (!composer) return null;

  // "Debussy: Clair de Lune" names the composer first, not the work.
  const names = composer.spellings.map(escape).join("|");
  const track = title
    .replace(new RegExp(`^(${names})\\s*:\\s*`, "i"), "")
    .trim();
  // The first colon outside brackets parts the work from its movement.
  const colon = track.search(/: ?(?![^(]*\))/);
  const head = colon > 0 ? track.slice(0, colon) : track;
  const rest = colon > 0 ? track.slice(colon + 1).trim() : "";

  const { codes, inside } = readNumbers(track, composer);
  const byAlias = findByAlias(track);
  const famous =
    findFamous(composer, codes, track) ??
    (byAlias?.composer === composer.name ? byAlias : undefined);
  const isClairDeLune =
    famous?.number === "L. 75" && /clair de lune/i.test(track);
  if (
    famous &&
    hasDigit(famous) &&
    !famous.number.startsWith("sym") &&
    !codes.some((code) => code.startsWith(famous.number))
  ) {
    // "Op. 27" alone says less than the number of the work.
    const wider = codes.findIndex((code) =>
      famous.number.startsWith(`${code} No. `),
    );
    codes.splice(Math.max(wider, 0), wider < 0 ? 0 : 1, famous.number);
  }

  const form = firstMatch(FORMS, head);
  const number = seriesNumber(
    head.replace(/\bOp(us)?\.? ?\d+[a-z]?[,:]? ?No\.? ?\d+/i, ""),
  );
  const built = form
    ? `${number ? `第${toChineseNumber(number)}` : ""}${form[1]}`
    : "";
  // One piece of a set without numbers: 裸体歌舞 becomes 裸体歌舞第一首.
  const trackNumber = seriesNumber(track);
  const ordinal =
    famous && !hasDigit(famous) && trackNumber
      ? `第${toChineseNumber(trackNumber)}首`
      : "";

  return {
    composer: composer.name,
    country: composer.country,
    title: famous
      ? `${famous.title || built}${ordinal}`
      : built || (pieceIn(track) ?? ""),
    nickname: famous
      ? famous.nickname
      : (/["“]([^"”]{3,40})["”]/.exec(track)?.[1] ?? ""),
    catalogue: codes
      .map((code, index) =>
        index === 0 && inside ? `${code} No. ${inside}` : code,
      )
      .join("，"),
    movement: isClairDeLune
      ? "第三曲，月光 Clair de lune"
      : (describePiece(rest) ??
        describeMovement(rest, form?.[2] ? `${form[2]}` : "乐章")),
    year: famous?.year ?? null,
  };
}
