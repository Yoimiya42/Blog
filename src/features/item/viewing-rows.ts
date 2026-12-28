import type { ExperienceInput } from "./schema";

export type DateField = "startedOn" | "finishedOn";

/** One viewing in the form. */
export interface ViewingRow extends ExperienceInput {
  /** Stable while rows come and go. */
  key: string;
  /**
   * The dates on show. They change with the status only, so clearing a date
   * does not remove its field.
   */
  dates: DateField[];
  /** Added by the form for the status, not by the owner. */
  isOffered: boolean;
}

function blankRow(key: string): ViewingRow {
  return {
    key,
    id: "",
    startedOn: "",
    finishedOn: "",
    city: "",
    dates: [],
    isOffered: true,
  };
}

function isUntouched(row: ViewingRow): boolean {
  return (
    row.isOffered &&
    row.startedOn === "" &&
    row.finishedOn === "" &&
    row.city === ""
  );
}

/** The date a viewing asks for. One still in progress has no finish. */
function askedDate(status: string, isNewest: boolean): DateField {
  return status === "DOING" && isNewest ? "startedOn" : "finishedOn";
}

/**
 * The asked date, plus any date that holds a value: none is ever hidden. A
 * period of a long-running game always asks when it began.
 */
function withDates(
  row: ViewingRow,
  asked: DateField,
  isLongRunning: boolean,
): ViewingRow {
  return {
    ...row,
    dates: (["startedOn", "finishedOn"] as const).filter(
      (field) =>
        field === asked ||
        row[field] !== "" ||
        (isLongRunning && field === "startedOn"),
    ),
  };
}

/** A wish needs no viewing, and one in progress needs an open one. */
function needsRow(rows: readonly ViewingRow[], status: string): boolean {
  if (status === "WISHLIST") return false;
  if (status === "DOING") return rows.length === 0 || rows[0].finishedOn !== "";
  return rows.length === 0;
}

/**
 * The rows for a status, newest first. A row the form offered goes again when
 * it is still blank: saved, it would count as a viewing without a date.
 */
export function rowsForStatus(
  rows: readonly ViewingRow[],
  status: string,
  newKey: () => string,
  isLongRunning = false,
): ViewingRow[] {
  const kept = rows.filter((row) => !isUntouched(row));
  const next = needsRow(kept, status) ? [blankRow(newKey()), ...kept] : kept;

  return next.map((row, index) =>
    withDates(row, askedDate(status, index === 0), isLongRunning),
  );
}

export function toRows(
  experiences: readonly ExperienceInput[],
  status: string,
  newKey: () => string,
  isLongRunning = false,
): ViewingRow[] {
  return rowsForStatus(
    experiences.map((experience) => ({
      ...blankRow(newKey()),
      ...experience,
      isOffered: false,
    })),
    status,
    newKey,
    isLongRunning,
  );
}

/** A viewing dated `today` on top. Takes the place of a blank offered row. */
export function addRow(
  rows: readonly ViewingRow[],
  status: string,
  today: string,
  newKey: () => string,
  isLongRunning = false,
): ViewingRow[] {
  const asked = askedDate(status, true);
  const added = { ...blankRow(newKey()), [asked]: today, isOffered: false };

  return [
    withDates(added, asked, isLongRunning),
    ...rows.filter((row) => !isUntouched(row)),
  ];
}

/** The part of the rows that is saved. */
export function toExperienceInputs(
  rows: readonly ViewingRow[],
): ExperienceInput[] {
  return rows.map(({ id, startedOn, finishedOn, city }) => ({
    id,
    startedOn,
    finishedOn,
    city,
  }));
}

/** Today where the owner is, not in UTC. */
export function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
