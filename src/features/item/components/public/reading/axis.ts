import type { PublicItem } from "../../../server/public-item.service";

/** Months since year 0, so that spans are plain numbers. */
export function toMonth(date: string): number {
  // A date that knows only its year stands at the end of it.
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7) || 12) - 1;
}

export interface AxisEntry {
  item: PublicItem;
  /** First and last grid row of its bar; the last one is exclusive. */
  row: number;
  end: number;
  /** Bars side by side were read at the same time. */
  lane: number;
  isOpen: boolean;
}

export interface Axis {
  entries: AxisEntry[];
  months: { month: number; start: number; end: number; isEmpty: boolean }[];
  years: { year: number; start: number; end: number }[];
  lanes: number;
  /** Books that no date places on the axis. */
  undated: PublicItem[];
}

/**
 * Time runs up the page: now is at the top. Every month gets one grid row per
 * book finished in it, so bars and books share rows and nothing is measured in
 * the browser.
 */
export function drawAxis(items: readonly PublicItem[], now: number): Axis {
  const undated: PublicItem[] = [];
  const spans = items
    .flatMap((item) => {
      const [latest] = item.viewings;
      const isOpen = item.status === "DOING" && !latest?.finishedOn;
      const last = latest?.finishedOn ?? (isOpen ? null : latest?.startedOn);
      if (!isOpen && !last) {
        undated.push(item);
        return [];
      }
      const to = last ? toMonth(last) : now;
      const from = latest?.startedOn ? toMonth(latest.startedOn) : to;
      return [{ item, isOpen, to, from: Math.min(from, to) }];
    })
    .sort((one, other) => other.to - one.to || other.from - one.from);
  if (spans.length === 0) {
    return { entries: [], months: [], years: [], lanes: 0, undated };
  }

  const months: Axis["months"] = [];
  const rows = new Map<PublicItem, number>();
  const monthEnds = new Map<number, number>();
  const first = Math.min(...spans.map(({ from }) => from));
  let row = 1;
  for (let month = spans[0].to; month >= first; month -= 1) {
    const start = row;
    for (const span of spans) {
      if (span.to === month) rows.set(span.item, row++);
    }
    const isEmpty = row === start;
    if (isEmpty) row += 1;
    months.push({ month, start, end: row, isEmpty });
    monthEnds.set(month, row);
  }

  // A bar takes the first lane that is free where it begins.
  const laneEnds: number[] = [];
  const entries = spans.map(({ item, isOpen, from, to }) => {
    const start = rows.get(item)!;
    // A book read within its month needs no more than its own row, so books of
    // one month share a lane.
    const end = from === to ? start + 1 : monthEnds.get(from)!;
    const free = laneEnds.findIndex((taken) => taken <= start);
    const lane = free < 0 ? laneEnds.length : free;
    laneEnds[lane] = end;
    return { item, isOpen, row: start, end, lane };
  });

  const years: Axis["years"] = [];
  for (const { month, start, end } of months) {
    const year = Math.floor(month / 12);
    const last = years.at(-1);
    if (last?.year === year) last.end = end;
    else years.push({ year, start, end });
  }

  return { entries, months, years, lanes: laneEnds.length, undated };
}

/** Pages as thickness, the same for a book and for its bar, in pixels. */
export function thickness(pages: string): number {
  return Math.round(Math.max(5, Math.min(40, (Number(pages) || 200) / 26)));
}
