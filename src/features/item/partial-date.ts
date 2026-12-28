const PARTIAL_DATE =
  /^([12]\d{3})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$|^([12]\d{3})(\d{2})(\d{2})?$/;

/**
 * Reads `2025`, `2025-10`, or `2025-10-03` and returns that form (ADR-0048).
 * Slashes, dots, and bare digits are accepted too: a phone's number pad has no
 * hyphen. Null for anything else and for a date that does not exist.
 */
export function parsePartialDate(raw: string): string | null {
  const match = PARTIAL_DATE.exec(raw.trim());
  if (!match) return null;

  const year = match[1] ?? match[4];
  const month = (match[2] ?? match[5])?.padStart(2, "0");
  const day = (match[3] ?? match[6])?.padStart(2, "0");
  if (month === undefined) return year;
  if (month < "01" || month > "12") return null;
  if (day === undefined) return `${year}-${month}`;

  // Day 0 of the next month is the last day of this one.
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0));
  if (Number(day) < 1 || Number(day) > lastDay.getUTCDate()) return null;

  return `${year}-${month}-${day}`;
}

/** Compared at the shorter precision, as the database does. */
export function isInOrder(startedOn: string, finishedOn: string): boolean {
  const length = Math.min(startedOn.length, finishedOn.length);

  return finishedOn.slice(0, length) >= startedOn.slice(0, length);
}
