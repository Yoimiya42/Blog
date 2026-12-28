import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  getPublicItemService,
  ItemGrid,
  KeepBehindCard,
} from "@/features/item";
import { parsePageNumber } from "@/lib/page-number";

export const metadata: Metadata = { title: "影视" };

/** Films, series, documentaries, and anime (ADR-0047). */
export default async function LifeMoviesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { page } = await searchParams;
  const service = await getPublicItemService();
  const list = await service.listPage("movies", parsePageNumber(page));
  if (!list) notFound();

  return (
    <KeepBehindCard
      path="/life/movies"
      query={{ page: typeof page === "string" ? page : "" }}
    >
      <ItemGrid category="movies" list={list} />
    </KeepBehindCard>
  );
}
