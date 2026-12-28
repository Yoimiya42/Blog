import { Star } from "lucide-react";

import {
  lifeCategories,
  longRunning,
  type LifeCategory,
} from "@/config/content-types";

import type { PublicItem } from "../../server/public-item.service";

export function OriginalTitle({
  item,
  className,
}: {
  item: PublicItem;
  className: string;
}) {
  return item.original ? (
    <p className={className} lang={item.original.language ?? undefined}>
      {item.original.title}
    </p>
  ) : null;
}

/** The title with the familiar name of a classical work: 第十四钢琴奏鸣曲「月光」. */
export function titleOf({ title, facts }: PublicItem): string {
  return facts.nickname ? `${title}「${facts.nickname}」` : title;
}

/** Who made it, its number, and its year. */
export function creditsOf(item: PublicItem): (string | number)[] {
  const { creator, facts, year } = item;
  return [creator, facts.catalogue, year].flatMap((fact) => fact || []);
}

/**
 * The last time through a work that ended. A repeat that is still going on
 * stands before it, and the lists are ordered by the finish (ADR-0048).
 */
export function lastFinished(
  item: PublicItem,
): PublicItem["viewings"][number] | undefined {
  return item.viewings
    .filter(({ finishedOn }) => finishedOn !== null)
    .toSorted((one, other) =>
      other.finishedOn!.localeCompare(one.finishedOn!),
    )[0];
}

export function ItemScore({ score }: { score: number | null }) {
  return score === null ? null : (
    <span className="life-score">
      <Star aria-hidden="true" />
      <span className="sr-only">评分</span>
      {score}
    </span>
  );
}

/** Null for a finished work, which needs no mark. */
export function statusLabel(
  category: LifeCategory,
  item: PublicItem,
): string | null {
  if (item.pace !== null) {
    if (item.status === "DOING") return longRunning.playing[item.pace];
    if (item.status === "DONE") return longRunning.left;
  }
  return item.status === "DONE"
    ? null
    : lifeCategories[category].status[item.status];
}
