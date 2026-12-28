import {
  getPublicItemService,
  ItemCard,
  MissingItemCard,
} from "@/features/item";

/** A card opened from a page, which stays behind it (ADR-0047). */
export default async function MovieCardOverPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = await (await getPublicItemService()).get("movies", id);

  return item ? (
    <ItemCard category="movies" item={item} key={id} over />
  ) : (
    <MissingItemCard category="movies" id={id} key={id} />
  );
}
