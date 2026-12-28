import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { ItemCover } from "../item-cover";
import { statusLabel } from "../item-facts";
import { ItemTiles } from "../item-tiles";
import { layOut, loveWeight, type Tile } from "./love";
import { LongRun } from "./long-run";

/** Width over height of the board on a wide and on a narrow screen. */
const WIDE = 1.75;
const NARROW = 0.25;
const EAGER_COVERS = 4;
/** The owner's tags that fit under a title. */
const TAGS_SHOWN = 2;

const placed = ({ left, top, width, height }: Tile, prefix: string) => ({
  [`--${prefix}l`]: `${left.toFixed(3)}%`,
  [`--${prefix}t`]: `${top.toFixed(3)}%`,
  [`--${prefix}w`]: `${width.toFixed(3)}%`,
  [`--${prefix}h`]: `${height.toFixed(3)}%`,
});

/**
 * The more a game is loved, the larger it is (Issue #233). The server lays the
 * board out for two shapes, so it stands without scripts.
 */
export function LoveMatrix({ items }: { items: PublicItem[] }) {
  const weighed = items
    .flatMap((item) =>
      item.score === null || item.status === "WISHLIST"
        ? []
        : [
            {
              item,
              score: item.score,
              weight: loveWeight(item.score, item.hours, item.pace !== null),
            },
          ],
    )
    .sort((one, other) => other.weight - one.weight);
  const weights = weighed.map(({ weight }) => weight);
  const wide = layOut(weights, WIDE);
  const narrow = layOut(weights, NARROW);
  const rest = items.filter(
    (item) => item.score === null || item.status === "WISHLIST",
  );

  return (
    <div className="games">
      {weighed.length > 0 ? (
        <ul className="love">
          {weighed.map(({ item, score }, index) => {
            const href = itemPath(item.category, item.id);
            const under = [
              item.pace === null ? null : statusLabel(item.category, item),
              item.tags.slice(0, TAGS_SHOWN).join("、"),
            ].filter(Boolean);

            return (
              <li
                className="love__tile"
                key={item.id}
                style={
                  {
                    ...placed(wide[index], "w"),
                    ...placed(narrow[index], "n"),
                  } as CSSProperties
                }
              >
                <ItemCover
                  category={item.category}
                  eager={index < EAGER_COVERS}
                  item={item}
                  sizes={
                    index < EAGER_COVERS
                      ? "(min-width: 48rem) 25vw, 60vw"
                      : "(min-width: 48rem) 15vw, 40vw"
                  }
                />
                <div className="love__text">
                  <div>
                    <h2>
                      <Link
                        data-entry={href}
                        href={href}
                        prefetch={false}
                        scroll={false}
                      >
                        {item.title}
                      </Link>
                    </h2>
                    {under.length > 0 ? <p>{under.join("，")}</p> : null}
                  </div>
                  <p className="love__score">
                    <span className="sr-only">评分</span>
                    {score}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      <LongRun items={items} now={new Date()} />
      {rest.length > 0 ? (
        <section className="games__rest">
          <h2>还没打分的</h2>
          <ItemTiles items={rest} />
        </section>
      ) : null}
    </div>
  );
}
