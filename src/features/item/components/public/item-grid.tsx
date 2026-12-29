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
import { ItemFilterBar } from "./item-filter-bar";
import { LoveMatrix } from "./games/love-matrix";
import { Strings } from "./music/strings";
import { ReadingAxis } from "./reading/reading-axis";
import { TicketList } from "./tickets/ticket-list";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "./item-facts";

interface ItemsProps {
  category: LifeCategory;
  items: PublicItem[];
}

/** Songs (FR-LIFE-12): the title, who sings it, and the owner's line. */
function ItemRows({ category, items }: ItemsProps) {
  return (
    <ul className="life-rows" role="list">
      {items.map((item) => {
        const href = itemPath(category, item.id);
        const facts = [
          ...creditsOf(item),
          statusLabel(category, item) ?? [],
        ].flat();

        return (
          <li className="life-row" key={item.id}>
            <div className="life-row__head">
              <h3 className="life-tile__title">
                <Link
                  data-entry={href}
                  href={href}
                  prefetch={false}
                  scroll={false}
                >
                  {titleOf(item)}
                </Link>
              </h3>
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

/**
 * Classical works on strings, and the songs below them (FR-LIFE-16). Strings
 * have an order of their own, so a chosen order shows every entry in rows.
 */
function Music({
  category,
  items,
  hasStrings,
}: ItemsProps & { hasStrings: boolean }) {
  const works = hasStrings
    ? items.filter(({ type }) => type === "CLASSICAL")
    : [];
  const songs = items.filter((item) => !works.includes(item));

  return (
    <div className="music">
      {works.length > 0 ? <Strings items={works} now={new Date()} /> : null}
      {songs.length > 0 ? (
        <section aria-labelledby="songs">
          <h2
            className={works.length > 0 ? "music__heading" : "sr-only"}
            id="songs"
          >
            歌
          </h2>
          <ItemRows category={category} items={songs} />
        </section>
      ) : null}
    </div>
  );
}

/** Each category has a display of its own (PRD 2.3). */
function Display({
  category,
  items,
  isByDate,
}: ItemsProps & { isByDate: boolean }) {
  switch (lifeCategories[category].layout) {
    case "tickets":
      return <TicketList isGrouped={isByDate} items={items} />;
    case "axis":
      return <ReadingAxis hasAxis={isByDate} items={items} />;
    case "love":
      return <LoveMatrix items={items} />;
    case "strings":
      return <Music category={category} hasStrings={isByDate} items={items} />;
  }
}

/** One category with its filters, its collections, and its display. */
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
      <h1 className="blog-page__title">{lifeCategories[category].heading}</h1>
      <CategoryNav current={category} sizes={list.sizes} />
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
      <Display
        category={category}
        isByDate={query.sort === "finished"}
        items={items}
      />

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
