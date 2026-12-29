import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { statusLabel, titleOf } from "../item-facts";
import { toHarp } from "./harp";
import { Pluck } from "./pluck";

const percent = (value: number) => `${value.toFixed(2)}%`;

/**
 * Classical works on strings (Issue #234): one string per composer, from birth
 * to death, and each work at the year it was written. The server lays it out.
 */
export function Strings({ items, now }: { items: PublicItem[]; now: Date }) {
  const { strands, ticks, eras } = toHarp(items, now.getUTCFullYear());
  const [first] = strands;
  const last = strands.at(-1)!;

  return (
    <section aria-labelledby="strings" className="strings">
      <header>
        <h2 id="strings">
          {strands.length > 1
            ? `从${first.composer}到${last.composer}`
            : first.composer}
        </h2>
        <p>一位作曲家一根弦，从出生拉到去世；圆点是作品，落在写成的那一年。</p>
      </header>
      <div className="strings__plot">
        <div aria-hidden="true" className="strings__axis">
          {eras.map(({ name, at, from }) => (
            <span key={name}>
              <span className="strings__era" style={{ left: percent(at) }}>
                {name}
              </span>
              {from === null ? null : (
                <span
                  className="strings__edge"
                  style={{ left: percent(from) }}
                />
              )}
            </span>
          ))}
          {ticks.map(({ year, at }) => (
            <span
              className="strings__year"
              data-half={year % 100 !== 0 || undefined}
              key={year}
              style={{ left: percent(at) }}
            >
              {year}
            </span>
          ))}
        </div>
        <ol role="list">
          {strands.map((strand, index) => (
            <li
              className="strand"
              key={strand.composer}
              style={
                {
                  "--from": percent(strand.from),
                  "--long": percent(strand.to - strand.from),
                  "--lanes": strand.lanes,
                  // Older strings are thicker, as at the low end of a piano.
                  "--thick": `${(2.4 - (1.6 * index) / Math.max(1, strands.length - 1)).toFixed(2)}px`,
                } as CSSProperties
              }
            >
              <h3>
                {strand.composer}
                {strand.about ? <span>{strand.about}</span> : null}
              </h3>
              <Pluck />
              <ul role="list">
                {strand.notes.map(({ item, part, ...note }) => {
                  const href = itemPath(item.category, item.id);
                  const status = statusLabel(item.category, item);
                  return (
                    <li
                      className="note"
                      data-undated={!note.isDated || undefined}
                      key={item.id}
                      style={
                        {
                          "--at": percent(note.at),
                          "--lane": note.lane,
                          "--ems": note.ems.toFixed(1),
                        } as CSSProperties
                      }
                    >
                      <Link
                        data-entry={href}
                        href={href}
                        prefetch={false}
                        scroll={false}
                      >
                        {titleOf(item)}
                        {part || status ? (
                          <span>
                            {[part, status].filter(Boolean).join("，")}
                          </span>
                        ) : null}
                        <span className="sr-only">
                          {item.year ? `，${item.year} 年` : "，年份不详"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
