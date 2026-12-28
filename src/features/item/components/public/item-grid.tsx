import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { lifeCategories, type LifeCategory } from "@/config/content-types";

import { isFiltered, listPath, toListParams } from "../../list-query";
import { collectionPath, itemPath } from "../../schema";
import type {
  PublicItem,
  PublicItemPage,
} from "../../server/public-item.service";
import { CategoryNav } from "./category-nav";
import { filterControls } from "./filter-controls";
import { ItemCover } from "./item-cover";
import { ItemFilterBar } from "./item-filter-bar";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "./item-facts";

/** Column widths of `.life-grid` in life.css. */
const SIZES = "(min-width: 62.5rem) 12.5rem, (min-width: 48rem) 23vw, 30vw";
/** The first row at the widest layout. */
const EAGER_COVERS = 5;

interface ItemsProps {
  category: LifeCategory;
  items: PublicItem[];
}

function ItemTiles({ category, items }: ItemsProps) {
  return (
    <ul className="life-grid">
      {items.map((item, index) => {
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

/** Songs (FR-LIFE-12): the title, who sings it, and the owner's line. */
function ItemRows({ category, items }: ItemsProps) {
  return (
    <ul className="life-rows">
      {items.map((item) => {
        const href = itemPath(category, item.id);
        const facts = [
          ...creditsOf(item),
          statusLabel(category, item) ?? [],
        ].flat();

        return (
          <li className="life-row" key={item.id}>
            <div className="life-row__head">
              <h2 className="life-tile__title">
                <Link
                  data-entry={href}
                  href={href}
                  prefetch={false}
                  scroll={false}
                >
                  {titleOf(item)}
                </Link>
              </h2>
              <ItemScore score={item.score} />
            </div>
            <OriginalTitle className="life-tile__original" item={item} />
            {facts.length > 0 ? (
              <p className="life-tile__facts">{facts.join(" · ")}</p>
            ) : null}
            {item.recommendation ? (
              <p className="life-row__line">{item.recommendation}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** One category: a grid led by covers (FR-LIFE-01), or rows of text. */
export function ItemGrid({
  category,
  list,
}: {
  category: LifeCategory;
  list: PublicItemPage;
}) {
  const { items, query, total, totalPages } = list;
  const params = toListParams({ ...query, page: 1 });
  const { page } = query;
  const pagePath = (target: number) =>
    listPath(category, toListParams({ ...query, page: target }));
  const controls = filterControls(category, list);
  const filtered = isFiltered(query);

  return (
    <div className="life-page">
      <h1 className="blog-page__title">{lifeCategories[category].label}</h1>
      <CategoryNav current={category} filled={list.categories} />
      {list.collections.length > 0 ? (
        <nav
          aria-label={lifeCategories[category].collection}
          className="life-lists"
        >
          <span aria-hidden="true" className="life-lists__label">
            {lifeCategories[category].collection}
          </span>
          {list.collections.map(({ id, title }) => (
            <Link href={collectionPath(id)} key={id} prefetch={false}>
              {title}
            </Link>
          ))}
        </nav>
      ) : null}
      {controls.length > 0 ? (
        <ItemFilterBar
          category={category}
          controls={controls}
          isFiltered={filtered}
          params={params}
        />
      ) : null}
      {filtered ? (
        <p className={total > 0 ? "sr-only" : undefined} role="status">
          {total > 0
            ? `找到 ${total} ${lifeCategories[category].unit}。`
            : "没有符合条件的内容。"}
        </p>
      ) : total === 0 ? (
        <p>还没有内容。</p>
      ) : null}
      {lifeCategories[category].layout === "rows" ? (
        <ItemRows category={category} items={items} />
      ) : (
        <ItemTiles category={category} items={items} />
      )}

      {totalPages > 1 ? (
        <nav aria-label="分页" className="pagination">
          {page > 1 ? (
            <Link href={pagePath(page - 1)}>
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
            <Link href={pagePath(page + 1)}>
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
