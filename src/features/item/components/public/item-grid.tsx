import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { lifeCategories, type LifeCategory } from "@/config/content-types";

import { itemPath } from "../../schema";
import type { PublicItemPage } from "../../server/public-item.service";
import { ItemCover } from "./item-cover";
import { ItemScore, OriginalTitle, statusLabel } from "./item-facts";

/** Column widths of `.life-grid` in life.css. */
const SIZES = "(min-width: 62.5rem) 12.5rem, (min-width: 48rem) 23vw, 30vw";
/** The first row at the widest layout. */
const EAGER_COVERS = 5;

/** One category as a cover-led grid (FR-LIFE-01). */
export function ItemGrid({
  category,
  list,
}: {
  category: LifeCategory;
  list: PublicItemPage;
}) {
  const { items, page, totalPages } = list;
  const path = `/life/${category}`;

  return (
    <div className="life-page">
      <h1 className="blog-page__title">{lifeCategories[category].label}</h1>
      {items.length === 0 ? <p>还没有内容。</p> : null}
      <ul className="life-grid">
        {items.map((item, index) => {
          const href = itemPath(category, item.id);
          const status = statusLabel(category, item);

          return (
            <li className="life-tile" key={item.id}>
              <ItemCover
                eager={index < EAGER_COVERS}
                item={item}
                sizes={SIZES}
              />
              <h2 className="life-tile__title">
                {/* The card opens over the list, which must not move. */}
                <Link data-entry={href} href={href} scroll={false}>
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

      {totalPages > 1 ? (
        <nav aria-label="分页" className="pagination">
          {page > 1 ? (
            <Link href={page === 2 ? path : `${path}?page=${page - 1}`}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              上一页
            </Link>
          ) : (
            <span />
          )}
          <span className="pagination__status">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={`${path}?page=${page + 1}`}>
              下一页
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
