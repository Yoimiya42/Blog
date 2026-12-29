import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { listPath } from "../../list-query";
import { collectionPath } from "../../schema";
import type { PublicCollection } from "../../server/public-item.service";
import { CoverColours } from "./cover-colours";
import { PlaylistRecord } from "./music/record";
import { Poster } from "./poster/poster";
import { BookShelf } from "./reading/book-shelf";

/** The way back, and to the other collections where the display links them. */
function Ways({
  collection: { id, category, siblings },
}: {
  collection: PublicCollection;
}) {
  const { label, collection: kind } = lifeCategories[category];

  return (
    <div className="life-set__ways">
      <p className="life-set__back">
        <Link href={listPath(category)} prefetch={false}>
          <ChevronLeft aria-hidden="true" />
          {label}
        </Link>
      </p>
      {siblings.length > 1 ? (
        <nav aria-label={kind}>
          {siblings.map((sibling) => (
            <Link
              aria-current={sibling.id === id ? "page" : undefined}
              href={collectionPath(sibling.id)}
              key={sibling.id}
              prefetch={false}
            >
              {sibling.title}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

/**
 * A whole collection at once (FR-LIFE-13): a visitor sees ten works together
 * and never pages through them. Each category has a display of its own.
 */
export function CollectionPage({
  collection,
}: {
  collection: PublicCollection;
}) {
  const { category, title, description, ranked, works } = collection;
  const { unit, collection: kind, collectionLayout } = lifeCategories[category];

  switch (collectionLayout) {
    case "poster":
      return (
        <>
          {/* It hangs on a wall in the colour of its first cover. */}
          <CoverColours of=".poster-page" />
          <div className="life-page poster-page">
            <Ways collection={collection} />
            <Poster collection={collection} />
          </div>
        </>
      );
    case "record":
      return (
        <div className="life-page">
          <Ways collection={collection} />
          <PlaylistRecord collection={collection} />
        </div>
      );
    case "shelf":
      return (
        <div className="life-page">
          <Ways collection={collection} />
          <h1 className="blog-page__title">{title}</h1>
          <p className="life-set__about">
            {description ? <span>{description}</span> : null}
            <span className="life-set__size">
              {kind} · {works.length} {unit}
            </span>
          </p>
          <BookShelf ranked={ranked} works={works} />
        </div>
      );
  }
}
