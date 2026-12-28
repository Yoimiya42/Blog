import Link from "next/link";

import { itemPath } from "../../schema";
import type { PublicItem } from "../../server/public-item.service";
import { ItemCover } from "./item-cover";
import { ItemScore, OriginalTitle, statusLabel } from "./item-facts";

/** Column widths of `.life-grid` in life.css. */
const SIZES = "(min-width: 62.5rem) 12.5rem, (min-width: 48rem) 23vw, 30vw";
/** The first row at the widest layout. */
const EAGER_COVERS = 5;

/** Entries as a grid led by their covers (FR-LIFE-01). */
export function ItemTiles({ items }: { items: PublicItem[] }) {
  return (
    <ul className="life-grid">
      {items.map((item, index) => {
        const { category } = item;
        const href = itemPath(category, item.id);
        const status = statusLabel(category, item);

        return (
          <li className="life-tile" key={item.id}>
            <ItemCover
              category={category}
              eager={index < EAGER_COVERS}
              item={item}
              sizes={SIZES}
            />
            <h2 className="life-tile__title">
              {/* The card opens over the list, which must not move. Up to 60
                    links: prefetched, each would render a page (#58). */}
              <Link
                data-entry={href}
                href={href}
                prefetch={false}
                scroll={false}
              >
                {item.title}
              </Link>
            </h2>
            <OriginalTitle className="life-tile__original" item={item} />
            {item.year !== null || item.score !== null || status ? (
              <p className="life-tile__facts">
                {item.year === null ? null : <span>{item.year}</span>}
                {status ? <span>{status}</span> : null}
                <ItemScore score={item.score} />
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
