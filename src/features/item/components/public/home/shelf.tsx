import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import type { LifeCategory } from "@/config/content-types";

import { itemPath } from "../../../schema";
import type { PublicItem } from "../../../server/public-item.service";
import { ItemCover } from "../item-cover";

/**
 * Real heights in centimetres: a DVD case, a paperback, a game case, and a
 * record. The shelf keeps true proportions, as it does at home.
 */
const HEIGHTS: Record<LifeCategory, number> = {
  movies: 19,
  books: 21,
  games: 17,
  music: 31,
};

function Thing({ item, order }: { item: PublicItem; order: number }) {
  const href = itemPath(item.category, item.id);
  // The cover keeps its own shape; without one it is a plain case.
  const ratio = item.cover ? item.cover.width / item.cover.height : 2 / 3;

  return (
    <li
      className="thing"
      data-kind={item.category}
      style={
        {
          "--tall": HEIGHTS[item.category],
          "--ratio": item.category === "music" ? 1 : ratio.toFixed(3),
          "--order": order,
        } as CSSProperties
      }
    >
      <Link data-entry={href} href={href} prefetch={false} scroll={false}>
        {/* Not eager: every page prefetches the home, and the framework loads
            the eager images of a prefetched page as well. */}
        <ItemCover
          category={item.category}
          framed
          item={item}
          sizes="(min-width: 48rem) 20rem, 14rem"
        />
        <span className="sr-only">{item.title}</span>
      </Link>
    </li>
  );
}

/** Things on a board; its front edge carries the labels (Issue #236). */
export function Shelf({
  items,
  children,
}: {
  items: PublicItem[];
  children: ReactNode;
}) {
  return (
    <div className="board">
      <ul className="board__things">
        {items.map((item, index) => (
          <Thing item={item} key={item.id} order={index} />
        ))}
      </ul>
      <div className="board__edge">{children}</div>
    </div>
  );
}
