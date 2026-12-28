import { lifeCategories } from "@/config/content-types";

import type { CollectionInput } from "../collection-schema";

export const collectionCopyKey = (id?: string) => `collection:${id ?? "new"}`;

/** Guards the copy on this device (ADR-0051). */
export function isCollectionDraft(value: unknown): value is CollectionInput {
  if (typeof value !== "object" || value === null) return false;
  const { category, title, description, ranked, entries } = value as Record<
    string,
    unknown
  >;

  return (
    typeof category === "string" &&
    Object.hasOwn(lifeCategories, category) &&
    typeof title === "string" &&
    typeof description === "string" &&
    typeof ranked === "boolean" &&
    Array.isArray(entries) &&
    entries.every(
      (entry) =>
        typeof entry?.itemId === "string" && typeof entry?.note === "string",
    )
  );
}

/** Whether both would be stored the same. The server trims the text. */
export function isSameCollection(
  one: CollectionInput,
  other: CollectionInput,
): boolean {
  const toText = ({ entries, ...rest }: CollectionInput) =>
    JSON.stringify([
      rest.category,
      rest.title.trim(),
      rest.description.trim(),
      rest.ranked,
      entries.map(({ itemId, note }) => [itemId, note.trim()]),
    ]);

  return toText(one) === toText(other);
}
