import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import { yearPath } from "../../../schema";

import type { LifeNumbers as Numbers } from "../../../server/public-item.service";

/** Share of the longest bar. Every bar has its number beside it. */
const width = (total: number, most: number) =>
  `${Math.round((total / Math.max(most, 1)) * 100)}%`;

/** What was finished each year, and how it was scored (FR-LIFE-07). */
export function LifeNumbers({ numbers }: { numbers: Numbers }) {
  const { years, average, scores } = numbers;
  if (years.length === 0 && average === null) return null;

  const busiest = Math.max(...years.map(({ total }) => total));
  const commonest = Math.max(...scores.map(({ total }) => total));

  return (
    <section className="life-home__section life-numbers">
      {years.length > 0 ? (
        <div>
          <h2 className="life-home__heading">每年</h2>
          <ul>
            {years.map(({ year, total, sizes }) => (
              <li className="life-bar" key={year}>
                <Link
                  className="life-bar__name"
                  href={yearPath(year)}
                  prefetch={false}
                >
                  {year}
                </Link>
                <span className="life-bar__track">
                  <span
                    aria-hidden="true"
                    className="life-bar__fill"
                    style={{ width: width(total, busiest) }}
                  />
                  <span className="life-bar__text">
                    {sizes
                      .map(
                        ({ category, size }) =>
                          `${lifeCategories[category].label} ${size}`,
                      )
                      .join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {average !== null ? (
        <div>
          <h2 className="life-home__heading">
            评分<span className="life-home__size">平均 {average}</span>
          </h2>
          <ul>
            {scores.map(({ score, total }) => (
              <li className="life-bar" key={score}>
                <span className="life-bar__name">{score} 分</span>
                <span className="life-bar__track">
                  <span
                    aria-hidden="true"
                    className="life-bar__fill"
                    style={{ width: width(total, commonest) }}
                  />
                  <span className="life-bar__text">{total}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
