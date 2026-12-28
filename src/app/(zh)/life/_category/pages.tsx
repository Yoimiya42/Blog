import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { lifeCategories, type LifeCategory } from "@/config/content-types";
import {
  getPublicItemService,
  ItemCard,
  ItemGrid,
  KeepBehindCard,
  MissingItemCard,
  parseListQuery,
  toListParams,
} from "@/features/item";

/**
 * The three pages of a category (ADR-0047). Each category names them in route
 * files of its own: a dynamic `[category]` would make the card slot take over
 * every other address of two segments, such as a collection.
 */
export function listPage(category: LifeCategory) {
  return async function LifeListPage({
    searchParams,
  }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
  }) {
    const query = parseListQuery(await searchParams);
    if (!query) notFound();
    const list = await (await getPublicItemService()).listPage(category, query);
    if (!list) notFound();

    return (
      <KeepBehindCard path={`/life/${category}`} query={toListParams(query)}>
        <ItemGrid category={category} list={list} />
      </KeepBehindCard>
    );
  };
}

export function listMetadata(category: LifeCategory): Metadata {
  return { title: lifeCategories[category].label };
}

interface EntryProps {
  params: Promise<{ id: string }>;
}

/** An address opened directly or reloaded: the category with the card open. */
export function entryPage(category: LifeCategory) {
  // Metadata and the page read the same entry; one query per request.
  const loadItem = cache(async (id: string) =>
    (await getPublicItemService()).get(category, id),
  );

  async function generateMetadata({ params }: EntryProps): Promise<Metadata> {
    const item = await loadItem((await params).id);
    if (!item) return {};

    return {
      title: item.title,
      description: item.recommendation || undefined,
    };
  }

  async function LifeEntryPage({ params }: EntryProps) {
    const { id } = await params;
    const item = await loadItem(id);
    if (!item) notFound();

    const list = await (await getPublicItemService()).listPage(category);

    return (
      <>
        {list ? <ItemGrid category={category} list={list} /> : null}
        <ItemCard category={category} item={item} key={id} over={false} />
      </>
    );
  }

  return { generateMetadata, LifeEntryPage };
}

/** A card opened from a page, which stays behind it. */
export function cardPage(category: LifeCategory) {
  return async function CardOverPage({ params }: EntryProps) {
    const { id } = await params;
    const item = await (await getPublicItemService()).get(category, id);

    return item ? (
      <ItemCard category={category} item={item} key={id} over />
    ) : (
      <MissingItemCard category={category} id={id} key={id} />
    );
  };
}
