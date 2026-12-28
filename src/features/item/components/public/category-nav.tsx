import Link from "next/link";

import {
  LIFE_CATEGORIES,
  lifeCategories,
  type LifeCategory,
} from "@/config/content-types";

import { listPath } from "../../list-query";

/** Moves between the categories that have entries. One needs no choice. */
export function CategoryNav({
  current,
  filled,
}: {
  current: LifeCategory;
  /** Categories with at least one entry. */
  filled: readonly LifeCategory[];
}) {
  const shown = LIFE_CATEGORIES.filter(
    (category) => category === current || filled.includes(category),
  );
  if (shown.length < 2) return null;

  return (
    <nav aria-label="分类" className="life-categories">
      {shown.map((category) => (
        <Link
          aria-current={category === current ? "page" : undefined}
          href={listPath(category)}
          key={category}
          prefetch={false}
        >
          {lifeCategories[category].label}
        </Link>
      ))}
    </nav>
  );
}
