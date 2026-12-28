import Link from "next/link";
import type { CSSProperties } from "react";

import { lifeCategories } from "@/config/content-types";

import { itemPath } from "../../../schema";
import type { PublicCollection } from "../../../server/public-item.service";
import { CoverColours } from "../cover-colours";
import { ItemCover } from "../item-cover";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "../item-facts";
import { linesOf } from "./lines";

/** Works on one line of a wide and of a narrow poster. */
const WIDE = 4;
const NARROW = 3;
const EAGER_COVERS = 6;

/** A long title gets smaller type, in percent of the poster's width. */
function titleSize(title: string): number {
  if (title.length <= 14) return 9.6;
  return title.length <= 36 ? 6 : 4;
}

/**
 * A collection of films or games as one poster (Issue #235). The server gives
 * every work its place on a wide and on a narrow poster, so it stands without
 * scripts. What the covers cannot say follows as the credits.
 */
export function Poster({ collection }: { collection: PublicCollection }) {
  const { category, title, description, ranked, works } = collection;
  const { unit, collection: kind } = lifeCategories[category];
  const wide = linesOf(works.length, WIDE, ranked);
  const narrow = linesOf(works.length, NARROW, ranked);

  return (
    <article className="poster" data-ranked={ranked || undefined}>
      <CoverColours of=".poster__work" />
      <header className="poster__head">
        <h1 style={{ "--size": titleSize(title) } as CSSProperties}>{title}</h1>
        {description ? <p>{description}</p> : null}
      </header>
      {/* Safari drops the list role of a list without markers. */}
      <ol className="poster__works" role="list">
        {works.map(({ item }, index) => {
          const href = itemPath(item.category, item.id);
          return (
            <li
              className="poster__work"
              data-line={Math.min(wide[index].line, 4)}
              data-narrow={Math.min(narrow[index].line, 4)}
              key={item.id}
              style={
                {
                  "--wide": wide[index].across,
                  "--narrow": narrow[index].across,
                } as CSSProperties
              }
            >
              <ItemCover
                category={item.category}
                eager={index < EAGER_COVERS}
                item={item}
                sizes={`(min-width: 58rem) ${Math.ceil(56 / wide[index].across)}rem, ${Math.ceil(100 / narrow[index].across)}vw`}
              />
              <h2>
                {ranked ? (
                  <span className="poster__rank">
                    <span className="sr-only">第</span>
                    {index + 1}
                    <span className="sr-only">名</span>
                  </span>
                ) : null}
                <Link
                  data-entry={href}
                  href={href}
                  prefetch={false}
                  scroll={false}
                >
                  {item.title}
                </Link>
              </h2>
            </li>
          );
        })}
      </ol>
      <p className="poster__size">
        {kind} · {works.length} {unit}
      </p>
      <ol className="poster__credits" role="list">
        {works.map(({ item, note }, index) => {
          const facts = [
            ...creditsOf(item),
            statusLabel(item.category, item) ?? [],
          ].flat();
          return (
            <li key={item.id}>
              {ranked ? <span>{index + 1}</span> : null}
              <div>
                <div className="poster__facts">
                  <strong>{titleOf(item)}</strong>
                  <OriginalTitle className="poster__original" item={item} />
                  {facts.length > 0 ? <span>{facts.join(" · ")}</span> : null}
                  <ItemScore score={item.score} />
                </div>
                {note ? <p className="poster__note">{note}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
