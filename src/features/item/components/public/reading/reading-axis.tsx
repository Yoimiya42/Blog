import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { ItemCover } from "../item-cover";
import { OriginalTitle, statusLabel } from "../item-facts";
import { drawAxis, thickness } from "./axis";

const EAGER_COVERS = 3;

const readingOf = (item: PublicItem): string | null => {
  const [latest] = item.viewings;
  const month = (date: string) => date.slice(0, 7);
  if (!latest?.finishedOn) {
    return latest?.startedOn && item.status === "DOING"
      ? `${month(latest.startedOn)} 至今，正在读`
      : statusLabel(item.category, item);
  }
  const { startedOn, finishedOn } = latest;
  return startedOn && month(startedOn) !== month(finishedOn)
    ? `${month(startedOn)} 至 ${month(finishedOn)}`
    : month(finishedOn);
};

/** A book drawn as a plan: its cover, and its pages from the side. */
function Book({ item, eager }: { item: PublicItem; eager: boolean }) {
  const href = itemPath(item.category, item.id);
  const { country, pages } = item.facts;
  const facts = [item.creator, country, item.year].filter(Boolean);
  const reading = readingOf(item);

  return (
    <article
      className="book"
      style={{ "--thick": `${thickness(pages)}px` } as CSSProperties}
    >
      <div className="book__plan">
        <div className="book__views">
          <ItemCover
            category={item.category}
            eager={eager}
            item={item}
            sizes="(min-width: 48rem) 7.25rem, 4.25rem"
          />
          {pages ? <span aria-hidden="true" className="book__side" /> : null}
        </div>
        {pages ? <p className="book__pages">{pages} 页</p> : null}
      </div>
      <div className="book__text">
        <h3 className="book__title">
          <Link data-entry={href} href={href} prefetch={false} scroll={false}>
            {item.title}
          </Link>
        </h3>
        <OriginalTitle className="book__original" item={item} />
        {facts.length > 0 ? <p>{facts.join("，")}</p> : null}
        {reading ? <p className="book__when">{reading}</p> : null}
        {item.recommendation ? (
          <p className="book__line">{item.recommendation}</p>
        ) : null}
      </div>
      {item.score === null ? null : (
        <p className="book__score">
          <span className="sr-only">评分</span>
          {item.score}
        </p>
      )}
    </article>
  );
}

/** Books still to be read stand above the axis as dashed outlines. */
function Wanted({ items }: { items: PublicItem[] }) {
  if (items.length === 0) return null;

  return (
    <section className="reading__wanted">
      <h2>还没读</h2>
      <ul>
        {items.map((item) => {
          const href = itemPath(item.category, item.id);
          return (
            <li
              key={item.id}
              style={
                {
                  "--thick": `${thickness(item.facts.pages)}px`,
                } as CSSProperties
              }
            >
              <span aria-hidden="true" />
              <p>
                <Link
                  data-entry={href}
                  href={href}
                  prefetch={false}
                  scroll={false}
                >
                  {item.title}
                </Link>
                {item.creator ? <small>{item.creator}</small> : null}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Books on a blueprint (Issue #232). One bar runs from the month a book was
 * opened to the month it was finished; its width is the page count.
 */
export function ReadingAxis({
  items,
  hasAxis,
}: {
  items: PublicItem[];
  /** Only the order by date runs along the axis. */
  hasAxis: boolean;
}) {
  const wanted = items.filter(({ status }) => status === "WISHLIST");
  const read = items.filter(({ status }) => status !== "WISHLIST");
  const pages = read.reduce(
    (sum, { status, facts }) =>
      sum + (status === "DONE" ? Number(facts.pages) || 0 : 0),
    0,
  );
  const now = new Date();
  const { entries, months, years, lanes, undated } = drawAxis(
    read,
    now.getUTCFullYear() * 12 + now.getUTCMonth(),
  );

  return (
    <div className="reading">
      {hasAxis && entries.length > 0 ? (
        <p className="reading__about">
          {pages > 0 ? `约 ${pages.toLocaleString("zh-CN")} 页。` : null}
          竖条从翻开画到合上，越粗页数越多；并排的，就是同时在读的。
        </p>
      ) : null}
      <Wanted items={wanted} />

      {hasAxis && entries.length > 0 ? (
        <div
          className="axis"
          style={
            {
              "--lanes": lanes,
              gridTemplateRows: `repeat(${months.at(-1)!.end - 1}, auto)`,
            } as CSSProperties
          }
        >
          {/* A year stays in view while its months scroll past. */}
          {years.map(({ year, start, end }) => (
            <h2
              className="axis__year"
              key={year}
              style={{ gridRow: `${start} / ${end}` }}
            >
              <span>{year}</span>
            </h2>
          ))}
          {months.map(({ month, start, end, isEmpty }) => (
            <p
              className="axis__month"
              data-empty={isEmpty || undefined}
              data-first={
                years.some((year) => year.start === start) || undefined
              }
              key={month}
              style={{ gridRow: `${start} / ${end}` }}
            >
              {(month % 12) + 1}
              <span> 月</span>
            </p>
          ))}
          {entries.map(({ item, row, end, lane, isOpen }) => (
            <span
              aria-hidden="true"
              className="axis__bar"
              data-open={isOpen || undefined}
              key={item.id}
              style={
                {
                  "--thick": `${thickness(item.facts.pages)}px`,
                  gridColumn: lane + 2,
                  gridRow: `${row} / ${end}`,
                } as CSSProperties
              }
            />
          ))}
          {entries.map(({ item, row, lane }, index) => (
            <div
              className="axis__book"
              key={item.id}
              style={{ gridRow: row, "--lane-at": lane } as CSSProperties}
            >
              <Book eager={index < EAGER_COVERS} item={item} />
            </div>
          ))}
        </div>
      ) : null}

      {hasAxis && undated.length > 0 ? (
        <section className="reading__undated">
          <h2>没记日期的</h2>
          {undated.map((item) => (
            <Book eager={false} item={item} key={item.id} />
          ))}
        </section>
      ) : null}
      {hasAxis
        ? null
        : read.map((item, index) => (
            <Book eager={index < EAGER_COVERS} item={item} key={item.id} />
          ))}
    </div>
  );
}
