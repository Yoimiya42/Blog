import { lifeOf } from "@/lib/metadata/classical/lives";

import type { PublicItem } from "../../../server/public-item.service";
import { titleOf } from "../item-facts";

export const ERAS = [
  { name: "巴洛克", from: 1600, to: 1750 },
  { name: "古典", from: 1750, to: 1820 },
  { name: "浪漫", from: 1820, to: 1900 },
  { name: "近现代", from: 1900, to: 2100 },
] as const;

/** The narrowest plot that places titles by year, in the size of its type. */
const PLOT_EMS = 50;
const TITLE_GAP_EMS = 1.5;
const MARGIN_YEARS = 12;
/** For a composer whose dates nobody typed. */
const FIRST_WORK_AT = 30;
const USUAL_LIFE = 60;

export interface Note {
  item: PublicItem;
  /** `第一乐章`, without what follows in another language. */
  part: string;
  /** Percent of the plot. */
  at: number;
  isDated: boolean;
  /** Rows below the string; no two titles of a row touch. */
  lane: number;
  /** Room for the title, in the size of its type. */
  ems: number;
}

export interface Strand {
  composer: string;
  /** `德国，1685–1750`. */
  about: string;
  /** Percent of the plot. */
  from: number;
  to: number;
  lanes: number;
  notes: Note[];
}

export interface Harp {
  strands: Strand[];
  ticks: { year: number; at: number }[];
  eras: { name: string; at: number; from: number | null }[];
}

/** Chinese characters are one em wide, the rest about half. */
const emsOf = (text: string): number =>
  [...text].reduce((sum, char) => sum + (char > "\u2e7f" ? 1 : 0.55), 0);

const partOf = ({ facts }: PublicItem): string =>
  facts.movement.replace(/\s*[A-Za-zÀ-ž(（].*$/u, "").trim();

/** One string per composer, from birth to death, the oldest at the top. */
export function toHarp(items: readonly PublicItem[], now: number): Harp {
  const byComposer = Map.groupBy(items, ({ creator }) => creator ?? "佚名");
  const lives = [...byComposer]
    .map(([composer, works]) => {
      const life = lifeOf(composer);
      const years = works.flatMap(({ year }) => year ?? []);
      const born =
        life?.born ??
        (years.length > 0 ? Math.min(...years) - FIRST_WORK_AT : 1800);
      const died = life
        ? (life.died ?? now)
        : Math.min(now, Math.max(born + USUAL_LIFE, ...years));
      const country = works.find(({ facts }) => facts.country)?.facts.country;
      const about = [country, life && `${life.born}–${life.died ?? ""}`]
        .filter(Boolean)
        .join("，");
      return { composer, works, about, born, died };
    })
    .sort((one, other) => one.born - other.born);

  const from = Math.min(...lives.map(({ born }) => born)) - MARGIN_YEARS;
  // A work can come out after its composer's death.
  const to = Math.max(
    ...lives.map(({ died }) => died),
    ...items.flatMap(({ year }) => year ?? []),
  );
  const place = (year: number) => ((year - from) / (to - from)) * 100;

  const strands = lives.map(({ composer, works, about, born, died }) => {
    /** Where the last title of each lane ends. */
    const ends: (number | undefined)[] = [];
    const notes = works
      .map((item) => ({ item, year: item.year ?? (born + died) / 2 }))
      .sort((one, other) => one.year - other.year)
      .map(({ item, year }) => {
        const part = partOf(item);
        const at = place(year);
        const ems = emsOf(titleOf(item) + part) + TITLE_GAP_EMS;
        const width = (ems / PLOT_EMS) * 100;
        // Near the right edge a title moves left as far as it must. On a wider
        // plot it moves less, and titles of one lane stay apart.
        const start = Math.min(at, 100 - width);
        // The composer's dates stand beside the first lane.
        let lane = start < place(born) ? 1 : 0;
        while ((ends[lane] ?? -Infinity) > start) lane += 1;
        ends[lane] = start + width;
        return {
          item,
          part,
          at,
          isDated: item.year !== null,
          lane,
          ems,
        };
      });
    return {
      composer,
      about,
      from: place(born),
      to: place(died),
      lanes: ends.length,
      notes,
    };
  });

  const first = Math.ceil(from / 50) * 50;
  return {
    strands,
    ticks: Array.from(
      { length: Math.max(0, Math.floor((to - first) / 50) + 1) },
      (_, index) => ({
        year: first + index * 50,
        at: place(first + index * 50),
      }),
    ),
    eras: ERAS.filter((era) => era.to > from && era.from < to).map((era) => ({
      name: era.name,
      at: (place(Math.max(from, era.from)) + place(Math.min(to, era.to))) / 2,
      from: era.from > from ? place(era.from) : null,
    })),
  };
}
