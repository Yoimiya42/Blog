import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPublicItemService,
  ItemGrid,
  KeepBehindCard,
  parseListQuery,
  toListParams,
} from "@/features/item";

export const metadata: Metadata = { title: "影视" };

/** Films, series, documentaries, and anime (ADR-0047). */
export default async function LifeMoviesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams);
  if (!query) notFound();
  const list = await (await getPublicItemService()).listPage("movies", query);
  if (!list) notFound();

  return (
    <KeepBehindCard path="/life/movies" query={toListParams(query)}>
      <ItemGrid category="movies" list={list} />
    </KeepBehindCard>
  );
}
