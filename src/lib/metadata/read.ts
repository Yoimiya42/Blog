/** Readers for answers of an outside service, whose shape is not trusted. */

export type Raw = Record<string, unknown>;

export function asRecord(value: unknown): Raw {
  return typeof value === "object" && value !== null ? (value as Raw) : {};
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** One line of text; blank for anything else. */
export function asLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
}

export function asLines(value: unknown): string[] {
  return asList(value)
    .map(asLine)
    .filter((line) => line !== "");
}

/** The year of `2001` or `2001-07-20`. */
export function asYear(value: unknown): number | null {
  const match = /^([12]\d{3})(?!\d)/.exec(String(value ?? ""));
  return match ? Number(match[1]) : null;
}

/** A list of creators as one display line. */
export function toCreditLine(names: string[]): string | null {
  return [...new Set(names)].slice(0, 3).join(" / ") || null;
}

/** Kana and Hangul settle the language; Han and Latin letters do not. */
export function languageOfScript(text: string): string | null {
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja";
  return /\p{Script=Hangul}/u.test(text) ? "ko" : null;
}
