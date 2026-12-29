import Link from "next/link";

import { lifeCategories, type LifeCategory } from "@/config/content-types";

import { listPath } from "../../list-query";
import type { CategorySize } from "../../server/public-item.service";

/**
 * The way to every category with its number of entries. An empty one stays, so
 * a visitor sees what the list holds.
 */
export function CategoryNav({
  current,
  sizes,
}: {
  current?: LifeCategory;
  sizes: readonly CategorySize[];
}) {
  return (
    <nav aria-label="分类" className="life-categories">
      {sizes.map(({ category, size }) => (
        <Link
          aria-current={category === current ? "page" : undefined}
          href={listPath(category)}
          key={category}
          prefetch={false}
        >
          {lifeCategories[category].label}
          <span className="life-categories__size">{size}</span>
        </Link>
      ))}
    </nav>
  );
}
