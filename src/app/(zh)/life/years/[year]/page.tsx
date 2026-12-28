import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  getPublicItemService,
  KeepBehindCard,
  YearPage,
} from "@/features/item";

type Props = { params: Promise<{ year: string }> };

// Metadata and the page read the same year; one read per request.
const loadYear = cache(async (year: string) =>
  /^[12]\d{3}$/.test(year)
    ? (await getPublicItemService()).getYear(Number(year))
    : null,
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = await loadYear((await params).year);
  return year ? { title: `${year.year} 年` } : {};
}

/** Everything finished in one year, by day (Issue #236). */
export default async function LifeYearPage({ params }: Props) {
  const { year } = await params;
  const loaded = await loadYear(year);
  if (!loaded) notFound();

  return (
    <KeepBehindCard path={`/life/years/${year}`} query={{}}>
      <YearPage year={loaded} />
    </KeepBehindCard>
  );
}
