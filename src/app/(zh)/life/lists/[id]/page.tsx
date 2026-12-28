import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  CollectionPage,
  getPublicItemService,
  KeepBehindCard,
} from "@/features/item";

type Props = { params: Promise<{ id: string }> };

// Metadata and the page read the same collection; one read per request.
const loadCollection = cache(async (id: string) =>
  (await getPublicItemService()).getCollection(id),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = await loadCollection((await params).id);
  if (!collection) return {};

  return {
    title: collection.title,
    description: collection.description || undefined,
  };
}

/** One collection of works (FR-LIFE-13). Its works open as cards over it. */
export default async function LifeCollectionPage({ params }: Props) {
  const { id } = await params;
  const collection = await loadCollection(id);
  if (!collection) notFound();

  return (
    <KeepBehindCard path={`/life/lists/${id}`} query={{}}>
      <CollectionPage collection={collection} />
    </KeepBehindCard>
  );
}
