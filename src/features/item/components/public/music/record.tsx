import { Headphones } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { lifeCategories } from "@/config/content-types";

import { itemPath } from "../../../schema";
import type { PublicCollection } from "../../../server/public-item.service";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "../item-facts";
import { sideName, toBands, toSeconds, toSides } from "./pressing";
import { Turntable } from "./turntable";

type Work = PublicCollection["works"][number];

function Song({
  work: { item, note },
  number,
}: {
  work: Work;
  number: number;
}) {
  const { category, facts, source } = item;
  const href = itemPath(category, item.id);
  const line = [
    ...creditsOf(item),
    facts.movement || [],
    statusLabel(category, item) ?? [],
  ].flat();

  return (
    <li className="song" data-song={item.id}>
      <span className="song__number">{number}</span>
      <div className="song__text">
        <h3>
          <Link data-entry={href} href={href} prefetch={false} scroll={false}>
            {titleOf(item)}
          </Link>
        </h3>
        <OriginalTitle className="song__facts" item={item} />
        <p className="song__facts">
          {line.length > 0 ? <span>{line.join("，")}</span> : null}
          <ItemScore score={item.score} />
        </p>
        {note ? <p className="song__note">{note}</p> : null}
      </div>
      {facts.length ? (
        <span className="song__length">{facts.length}</span>
      ) : null}
      {source ? (
        <Button asChild size="icon" variant="ghost">
          <a
            aria-label={`在 ${source.name} 上听《${item.title}》`}
            href={source.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Headphones aria-hidden="true" />
          </a>
        </Button>
      ) : null}
    </li>
  );
}

/** A playlist as a record; the list beside it holds every song. */
export function PlaylistRecord({
  collection,
}: {
  collection: PublicCollection;
}) {
  const { category, title, description, works } = collection;
  const { unit } = lifeCategories[category];
  const sides = toSides(works);
  const starts = sides.map((_, side) =>
    sides.slice(0, side).reduce((sum, songs) => sum + songs.length, 0),
  );

  return (
    <Turntable
      sides={sides.map((songs) => {
        const bands = toBands(
          songs.map(({ item }) => toSeconds(item.facts.length)),
        );
        return songs.map(({ item }, index) => ({
          ...bands[index],
          id: item.id,
          title: titleOf(item),
          cover: item.cover && {
            url: item.cover.url,
            srcSet: item.cover.srcSet,
          },
        }));
      })}
      title={title}
    >
      <h1>{title}</h1>
      <p className="record__about">
        {description ? <span>{description}</span> : null}
        <span>
          {sides.length > 1 ? `${sides.length} 面，` : null}
          {works.length} {unit}
        </span>
      </p>
      {sides.map((songs, side) => (
        <section
          aria-label={`${sideName(side)} 面`}
          data-side={side}
          key={side}
        >
          <h2>{sideName(side)} 面</h2>
          {/* Safari drops the list role of a list without markers. */}
          <ol role="list" start={starts[side] + 1}>
            {songs.map((work, index) => (
              <Song
                key={work.item.id}
                number={starts[side] + index + 1}
                work={work}
              />
            ))}
          </ol>
        </section>
      ))}
    </Turntable>
  );
}
