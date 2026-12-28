import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getPublicItemService, ItemCard, ItemGrid } from "@/features/item";

type Props = { params: Promise<{ id: string }> };

// Metadata and the page read the same entry; one query per request.
const loadItem = cache(async (id: string) =>
  (await getPublicItemService()).get("movies", id),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await loadItem((await params).id);
  if (!item) return {};

  return {
    title: item.title,
    description: item.recommendation || undefined,
  };
}

/** The address opened directly or reloaded: the category with the card open. */
export default async function MoviePage({ params }: Props) {
  const { id } = await params;
  const item = await loadItem(id);
  if (!item) notFound();

  const list = await (await getPublicItemService()).listPage("movies", 1);

  return (
    <>
      {list ? <ItemGrid category="movies" list={list} /> : null}
      <ItemCard category="movies" item={item} key={id} over={false} />
    </>
  );
}
