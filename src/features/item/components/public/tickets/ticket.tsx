import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { ItemCover } from "../item-cover";
import { lastFinished, statusLabel } from "../item-facts";
import { mainCountry, stockOf } from "./stock";

/** Two rows of holes; after them a number says it better. */
const HOLES_MAX = 10;

/** One hole per viewing, punched into the stub (FR-LIFE-14). */
function Holes({ times }: { times: number }) {
  if (times < 1) return null;
  const showsHoles = times <= HOLES_MAX;

  return (
    <p className="ticket__seen">
      <span aria-hidden={showsHoles || undefined}>
        看过{showsHoles ? null : ` ${times} 次`}
      </span>
      {showsHoles ? (
        <>
          <span className="sr-only">看过 {times} 次</span>
          <span aria-hidden="true" className="ticket__holes">
            {Array.from({ length: times }, (_, index) => (
              <i key={index} />
            ))}
          </span>
        </>
      ) : null}
    </p>
  );
}

/** The owner's half: score, city, date, and the holes. */
function Stub({ item }: { item: PublicItem }) {
  const status = statusLabel(item.category, item);
  const latest = lastFinished(item) ?? item.viewings[0];
  const date = latest?.finishedOn;

  return (
    <div className="ticket__stub">
      {item.score === null ? null : (
        <p className="ticket__score">
          <span className="sr-only">评分</span>
          {item.score}
        </p>
      )}
      <div className="ticket__when">
        {status ? <p className="ticket__state">{status}</p> : null}
        {latest?.city ? <p className="ticket__city">{latest.city}</p> : null}
        {date ? (
          <p className="ticket__date">
            <time dateTime={date}>{date.replaceAll("-", ".")}</time>
          </p>
        ) : null}
        <Holes times={item.timesSeen} />
      </div>
    </div>
  );
}

/** A torn cinema ticket: poster, face, and stub (Issue #231). */
export function Ticket({
  item,
  eager,
  order,
}: {
  item: PublicItem;
  eager: boolean;
  /** Its place in the list, for the entrance. */
  order: number;
}) {
  const href = itemPath(item.category, item.id);
  const { country, cast } = item.facts;
  // A Chinese original only repeats the name in other characters.
  const otherTitle = /^(?:zh|yue)/.test(item.original?.language ?? "")
    ? null
    : item.original;

  return (
    <li
      className="ticket"
      data-stock={stockOf(country).id}
      data-torn={item.status === "DONE" || undefined}
      style={{ "--order": order } as CSSProperties}
    >
      <div className="ticket__shape">
        <div className="ticket__face">
          <ItemCover
            category={item.category}
            eager={eager}
            item={item}
            sizes="(min-width: 77.5rem) 10rem, (min-width: 40rem) 12rem, 4rem"
          />
          <div className="ticket__print">
            {item.year === null ? null : (
              <span aria-hidden="true" className="ticket__year">
                {item.year}
              </span>
            )}
            <h3 className="ticket__title">
              <Link
                data-entry={href}
                href={href}
                prefetch={false}
                scroll={false}
              >
                {item.title}
              </Link>
            </h3>
            {otherTitle ? (
              <p
                className="ticket__original"
                lang={otherTitle.language ?? undefined}
              >
                {otherTitle.title}
              </p>
            ) : null}
            {item.creator ? (
              <p className="ticket__maker">{item.creator}</p>
            ) : null}
            {cast ? <p className="ticket__cast">{cast}</p> : null}
            <div className="ticket__foot">
              <p className="ticket__line">{item.recommendation}</p>
              <p className="ticket__country">
                <span className="sr-only">{item.year}</span>
                {mainCountry(country)}
              </p>
            </div>
          </div>
        </div>
        <Stub item={item} />
      </div>
    </li>
  );
}
