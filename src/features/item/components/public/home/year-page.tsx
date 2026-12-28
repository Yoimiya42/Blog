import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { itemPath, yearPath } from "../../../schema";
import type {
  FinishedItem,
  PublicYear,
} from "../../../server/public-item.service";
import { ItemCover } from "../item-cover";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const pad = (value: number) => String(value).padStart(2, "0");
const daysIn = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

function Entry({ entry }: { entry: FinishedItem }) {
  const { item } = entry;
  const href = itemPath(item.category, item.id);

  return (
    <Link data-entry={href} href={href} prefetch={false} scroll={false}>
      <ItemCover category={item.category} framed item={item} sizes="3rem" />
      <span className="sr-only">
        {entry.finishedOn}，{lifeCategories[item.category].seen}《{item.title}》
        {item.score === null ? null : `，${item.score} 分`}
      </span>
    </Link>
  );
}

/** One year, each cell a day (Issue #236). A vague date ends its month. */
export function YearPage({ year }: { year: PublicYear }) {
  const byDate = new Map<string, FinishedItem[]>();
  for (const entry of year.entries) {
    const list = byDate.get(entry.finishedOn) ?? [];
    byDate.set(entry.finishedOn, [...list, entry]);
  }
  const yearOnly = byDate.get(String(year.year)) ?? [];

  return (
    <div className="life-page year">
      <header className="year__head">
        <div className="year__title">
          <h1>{year.year}</h1>
          <nav aria-label="年份">
            {year.next ? (
              <Link
                aria-label={`${year.next} 年`}
                href={yearPath(year.next)}
                prefetch={false}
              >
                <ChevronRight aria-hidden="true" />
              </Link>
            ) : null}
            {year.previous ? (
              <Link
                aria-label={`${year.previous} 年`}
                href={yearPath(year.previous)}
                prefetch={false}
              >
                <ChevronLeft aria-hidden="true" />
              </Link>
            ) : null}
          </nav>
        </div>
        <ul className="year__sizes">
          {year.sizes.map(({ category, size }) => (
            <li key={category}>
              <strong>{size}</strong>
              {lifeCategories[category].label}
            </li>
          ))}
        </ul>
      </header>

      <div className="year__months">
        {MONTHS.map((month) => {
          const key = `${year.year}-${pad(month)}`;
          const vague = byDate.get(key) ?? [];
          return (
            <section aria-label={`${month} 月`} key={month}>
              <h2>
                {month}
                <span> 月</span>
              </h2>
              <ol role="list">
                {Array.from(
                  { length: daysIn(year.year, month) },
                  (_, offset) => {
                    const day = offset + 1;
                    const entries = byDate.get(`${key}-${pad(day)}`) ?? [];
                    return (
                      <li key={day}>
                        {entries.length === 0 ? (
                          <span aria-hidden="true">{day}</span>
                        ) : (
                          entries.map((entry) => (
                            <Entry entry={entry} key={entry.item.id} />
                          ))
                        )}
                      </li>
                    );
                  },
                )}
              </ol>
              <div className="year__vague">
                {vague.map((entry) => (
                  <Entry entry={entry} key={entry.item.id} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {yearOnly.length > 0 ? (
        <section className="year__rest">
          <h2>只记得是这一年</h2>
          <div>
            {yearOnly.map((entry) => (
              <Entry entry={entry} key={entry.item.id} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
