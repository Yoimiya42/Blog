import type { ReactNode } from "react";

import { lifeCategories, type LifeCategory } from "@/config/content-types";

import type { PublicItem } from "../../server/public-item.service";

/** `2025-10` as 2025年10月. A date is only as exact as the owner knows it. */
export function toChineseDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);

  return [
    `${year}年`,
    month === undefined ? "" : `${month}月`,
    day === undefined ? "" : `${day}日`,
  ].join("");
}

function Day({ date }: { date: string }) {
  return <time dateTime={date}>{toChineseDate(date)}</time>;
}

function period(
  { startedOn, finishedOn }: PublicItem["viewings"][number],
  /** What an open one began with. */
  began: string,
): ReactNode {
  if (startedOn && finishedOn && startedOn !== finishedOn) {
    return (
      <>
        <Day date={startedOn} />至<Day date={finishedOn} />
      </>
    );
  }
  if (finishedOn) return <Day date={finishedOn} />;

  return startedOn ? (
    <>
      <Day date={startedOn} />
      {began}
    </>
  ) : null;
}

/**
 * How often and when a work was seen (FR-LIFE-14). Once is no news, and what
 * the owner does not know is left out.
 */
export function ItemViewings({
  category,
  item,
}: {
  category: LifeCategory;
  item: PublicItem;
}) {
  const { timesSeen, viewings } = item;
  const showsTimes = timesSeen > 1 || (timesSeen > 0 && item.status !== "DONE");
  if (!showsTimes && viewings.length === 0) return null;

  return (
    <div className="life-card__viewings">
      {showsTimes ? (
        <p>
          {lifeCategories[category].seen} {timesSeen} 次
        </p>
      ) : null}
      {viewings.length > 0 ? (
        <ul>
          {viewings.map((viewing, index) => {
            const when = period(viewing, item.pace === null ? "开始" : "入坑");

            return (
              <li key={index}>
                {when}
                {when && viewing.city ? " · " : null}
                {viewing.city}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
