import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { listPath } from "../../list-query";
import type { PublicHome, PublicItem } from "../../server/public-item.service";
import { ItemTiles } from "./item-tiles";
import { LifeNumbers } from "./life-numbers";

function Section({ title, items }: { title: string; items: PublicItem[] }) {
  if (items.length === 0) return null;

  return (
    <section className="life-home__section">
      <h2 className="life-home__heading">{title}</h2>
      <ItemTiles items={items} />
    </section>
  );
}

/** What the owner is at now, what came last, and the way in (FR-LIFE-18). */
export function LifeHome({ home }: { home: PublicHome }) {
  const { current, finished, sizes, numbers } = home;

  return (
    <div className="life-page">
      <h1 className="blog-page__title">生活</h1>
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
      <Section items={current} title="此刻" />
      <Section items={finished} title="最近" />
      <LifeNumbers numbers={numbers} />
    </div>
  );
}
