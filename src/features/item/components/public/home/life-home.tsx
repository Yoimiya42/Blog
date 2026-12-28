import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { listPath } from "../../../list-query";
import type {
  PublicHome,
  PublicItem,
} from "../../../server/public-item.service";
import { lastFinished, statusLabel } from "../item-facts";
import { toChineseDate } from "../item-viewings";
import { LifeNumbers } from "./life-numbers";
import { Shelf } from "./shelf";

/** `在读《雪国》，2026年11月至今` */
function captionOf(item: PublicItem): string {
  const since = item.viewings[0]?.startedOn;
  return [
    `${statusLabel(item.category, item) ?? ""}《${item.title}》`,
    since ? `${toChineseDate(since)}至今` : null,
  ]
    .filter(Boolean)
    .join("，");
}

const lastFinish = (item: PublicItem) => lastFinished(item)?.finishedOn ?? "";

/** What the owner is at now, what came last, and the way in (FR-LIFE-18). */
export function LifeHome({ home }: { home: PublicHome }) {
  const { finished, sizes, numbers } = home;
  // A game played now and then is not what lies on the table today.
  const current = home.current.filter(({ pace }) => pace !== "CASUAL");
  const oldest = finished.at(-1);

  return (
    <div className="life-page life-home">
      <h1 className="blog-page__title">
        {current.length > 0 ? "最近在看这些" : "生活"}
      </h1>
      {sizes.length === 0 ? <p>还没有内容。</p> : null}
      {sizes.length > 0 ? (
        <nav aria-label="分类" className="life-categories">
          {sizes.map(({ category, size }) => (
            <Link href={listPath(category)} key={category} prefetch={false}>
              {lifeCategories[category].label}
              <span className="life-home__size">{size}</span>
            </Link>
          ))}
        </nav>
      ) : null}

      {current.length > 0 ? (
        <section aria-label="此刻">
          <Shelf items={current}>
            <ul>
              {current.map((item) => (
                <li key={item.id}>{captionOf(item)}</li>
              ))}
            </ul>
          </Shelf>
        </section>
      ) : null}
      {oldest ? (
        <section className="life-home__section">
          <h2 className="life-home__heading">刚放回架上的</h2>
          <Shelf items={finished}>
            <p>
              {finished.length > 1
                ? `${toChineseDate(lastFinish(oldest))}到${toChineseDate(lastFinish(finished[0]))}，${finished.length} 件。`
                : `${toChineseDate(lastFinish(oldest))}。`}
              点开任意一件，看分数和短评。
            </p>
          </Shelf>
        </section>
      ) : null}
      <LifeNumbers numbers={numbers} />
    </div>
  );
}
