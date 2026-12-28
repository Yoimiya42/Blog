import Link from "next/link";
import type { CSSProperties } from "react";

import { itemPath } from "../../../schema";
import type {
  PublicCollection,
  PublicItem,
} from "../../../server/public-item.service";
import { CoverColours } from "../cover-colours";
import { ItemCover } from "../item-cover";

/** Page count is physical thickness: 120 pages is a sliver, 1,600 a brick. */
function spineWidth(pages: string): number {
  const width = 32 + (Number(pages) || 250) / 11.5;
  return Math.round(Math.min(132, Math.max(46, width)));
}

/** Heights differ a little, as real books do, and never change. */
function spineHeight(id: string): number {
  const sum = [...id].reduce((total, char) => total + char.charCodeAt(0), 0);
  return 312 + (sum % 5) * 15;
}

/** Transliterated names end with the family name, after a dot. */
function familyName({ creator }: PublicItem): string {
  const [first] = (creator ?? "").split(" / ");
  return (
    first
      .split(/[·•・.]\s*/u)
      .filter(Boolean)
      .at(-1) ?? ""
  );
}

/** A book collection on one board (Issue #232). A spine opens its card. */
export function BookShelf({
  works,
  ranked,
}: Pick<PublicCollection, "works" | "ranked">) {
  const noted = works.filter(({ note }) => note !== "");

  return (
    <>
      <CoverColours of=".spine" />
      <ol className="shelf" role="list">
        {works.map(({ item }) => {
          const href = itemPath(item.category, item.id);
          return (
            <li
              className="spine"
              key={item.id}
              style={
                {
                  "--thick": `${spineWidth(item.facts.pages)}px`,
                  "--tall": `${spineHeight(item.id)}px`,
                } as CSSProperties
              }
            >
              {/* Only lends its colour. */}
              <ItemCover
                category={item.category}
                eager
                item={item}
                sizes="1px"
              />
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
              <span className="spine__author">{familyName(item)}</span>
            </li>
          );
        })}
      </ol>
      {ranked || noted.length > 0 ? (
        <ol className="shelf-notes" role="list">
          {works.map(({ item, note }, index) =>
            ranked || note ? (
              <li key={item.id}>
                <span>{ranked ? index + 1 : "·"}</span>
                <div>
                  <strong>{item.title}</strong>
                  {note ? <p>{note}</p> : null}
                </div>
              </li>
            ) : null,
          )}
        </ol>
      ) : null}
    </>
  );
}
