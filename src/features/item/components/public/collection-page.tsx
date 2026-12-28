import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { listPath } from "../../list-query";
import { itemPath } from "../../schema";
import type { PublicCollection } from "../../server/public-item.service";
import { ItemCover } from "./item-cover";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "./item-facts";
import { BookShelf } from "./reading/book-shelf";

/** The first rows of the widest layout. */
const EAGER_COVERS = 6;

function WorkRows({
  works,
  ranked,
}: Pick<PublicCollection, "works" | "ranked">) {
  return (
    <>
      {/* Safari drops the list role of a list without markers. */}
      <ol className="life-set" role="list">
        {works.map(({ item, note }, index) => {
          const { category } = item;
          const href = itemPath(category, item.id);
          const facts = [
            ...creditsOf(item),
            statusLabel(category, item) ?? [],
          ].flat();

          return (
            <li className="life-set__work" key={item.id}>
              {ranked ? (
                <span className="life-set__rank">
                  <span className="sr-only">第</span>
                  {index + 1}
                  <span className="sr-only">名</span>
                </span>
              ) : null}
              <ItemCover
                category={category}
                eager={index < EAGER_COVERS}
                item={item}
                sizes="5rem"
              />
              <div className="life-set__text">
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
                <OriginalTitle className="life-tile__original" item={item} />
                {facts.length > 0 || item.score !== null ? (
                  <p className="life-tile__facts">
                    {facts.length > 0 ? <span>{facts.join(" · ")}</span> : null}
                    <ItemScore score={item.score} />
                  </p>
                ) : null}
                {note ? <p className="life-set__note">{note}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * A whole collection at once (FR-LIFE-13). Small rows instead of large
 * covers: a visitor sees ten works together and never pages through them.
 */
export function CollectionPage({
  collection,
}: {
  collection: PublicCollection;
}) {
  const { category, title, description, ranked, works } = collection;
  const { label, unit, collection: kind } = lifeCategories[category];

  return (
    <div className="life-page">
      <p className="life-set__back">
        <Link href={listPath(category)} prefetch={false}>
          <ChevronLeft aria-hidden="true" />
          {label}
        </Link>
      </p>
      <h1 className="blog-page__title">{title}</h1>
      <p className="life-set__about">
        {description ? <span>{description}</span> : null}
        <span className="life-set__size">
          {kind} · {works.length} {unit}
        </span>
      </p>
      {category === "books" ? (
        <BookShelf ranked={ranked} works={works} />
      ) : (
        <WorkRows ranked={ranked} works={works} />
      )}
    </div>
  );
}
