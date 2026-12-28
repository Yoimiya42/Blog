import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { CoverColours } from "../cover-colours";
import { ItemCover } from "../item-cover";
import { statusLabel } from "../item-facts";

function toTime(date: string): number {
  const [year, month = 1, day = 1] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** `3 年 8 个月` between two partial dates, or up to `now`. */
export function timeSpan(from: string, to: string | null, now: Date): string {
  const [startYear, startMonth = 1] = from.split("-").map(Number);
  const [endYear, endMonth = startMonth] = to
    ? to.split("-").map(Number)
    : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const months = (endYear - startYear) * 12 + endMonth - startMonth;
  if (months < 1) return "不到一个月";

  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} 年`, rest && `${rest} 个月`]
    .filter(Boolean)
    .join(" ");
}

/**
 * Long-running games on one time axis (FR-LIFE-15). A thick bar is the main
 * game, a thin one is played now and then, and one that stops was left. A game
 * the owner came back to has a bar for each period.
 */
export function LongRun({ items, now }: { items: PublicItem[]; now: Date }) {
  const games = items
    .flatMap((item) => {
      const periods = item.viewings.flatMap(({ startedOn, finishedOn }) =>
        startedOn ? [{ startedOn, finishedOn }] : [],
      );
      return item.pace !== null && item.status !== "WISHLIST" && periods.length
        ? [{ item, periods: periods.toReversed() }]
        : [];
    })
    .sort((one, other) =>
      one.periods[0].startedOn.localeCompare(other.periods[0].startedOn),
    );
  if (games.length === 0) return null;

  const firstYear = Number(games[0].periods[0].startedOn.slice(0, 4));
  const from = Date.UTC(firstYear, 0, 1);
  const place = (time: number) =>
    Math.max(0, Math.min(100, ((time - from) / (now.getTime() - from)) * 100));
  const years = Array.from(
    { length: now.getUTCFullYear() - firstYear + 1 },
    (_, index) => firstYear + index,
  );

  return (
    <section aria-labelledby="long-run" className="long-run">
      <h2 id="long-run">一直在玩的，和玩过一阵的</h2>
      <p>
        这些游戏没有结局，所以不比时长，只看陪了多久。粗的是主力，停下来的是已经退游的。
      </p>
      <CoverColours of=".long-run__track" />
      <div className="long-run__board">
        <div aria-hidden="true" className="long-run__years">
          {years.map((year) => (
            <span
              key={year}
              style={{ left: `${place(Date.UTC(year, 0, 1))}%` }}
            >
              {year}
            </span>
          ))}
        </div>
        <ul>
          {games.map(({ item, periods }) => {
            const href = itemPath(item.category, item.id);
            const start = place(toTime(periods[0].startedOn));
            const latest = periods.at(-1)!;
            // Only a game still played runs up to today. A game that was left
            // without a date says nothing about how long it lasted.
            const isPlayed = item.status === "DOING";
            const facts = [
              statusLabel(item.category, item),
              latest.finishedOn || isPlayed
                ? timeSpan(latest.startedOn, latest.finishedOn, now)
                : null,
              item.score === null ? null : `${item.score} 分`,
            ].filter(Boolean);

            return (
              <li
                data-late={start > 45 || undefined}
                data-main={
                  (item.status === "DOING" && item.pace === "MAIN") || undefined
                }
                key={item.id}
                style={{ "--start": `${start}%` } as CSSProperties}
              >
                <p className="long-run__name">
                  <Link
                    data-entry={href}
                    href={href}
                    prefetch={false}
                    scroll={false}
                  >
                    {item.title}
                  </Link>
                  <span>{facts.join("，")}</span>
                </p>
                <div className="long-run__track">
                  {periods.map(({ startedOn, finishedOn }, index) => {
                    const left = place(toTime(startedOn));
                    const isOpen = isPlayed && index === periods.length - 1;
                    const right = finishedOn
                      ? place(toTime(finishedOn))
                      : isOpen
                        ? 100
                        : left;
                    return (
                      <span
                        className="long-run__bar"
                        key={index}
                        style={{
                          left: `${left}%`,
                          width: `max(0.75rem, ${right - left}%)`,
                        }}
                      >
                        {index === 0 ? (
                          <ItemCover
                            category={item.category}
                            item={item}
                            sizes="5rem"
                          />
                        ) : null}
                      </span>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
