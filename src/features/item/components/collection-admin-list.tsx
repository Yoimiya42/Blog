import Link from "next/link";

import { lifeCategories } from "@/config/content-types";

import type { CollectionSummary } from "../collection-schema";
import { DeleteCollectionButton } from "./delete-collection-button";

/** Owner list of collections, last changed first (FR-ADMIN-34). */
export function CollectionAdminList({
  collections,
}: {
  collections: CollectionSummary[];
}) {
  if (collections.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No collections yet. One needs entries from the life list.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-card">
      {collections.map(({ id, category, title, size }) => (
        <li className="flex items-center gap-2 p-2 pl-4" key={id}>
          <Link
            className="min-w-0 flex-1 rounded-control py-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            href={`/admin/life/lists/${id}`}
          >
            <span className="block truncate font-medium">{title}</span>
            <span className="block text-xs text-muted-foreground tabular-nums">
              <span lang="zh-Hans">{lifeCategories[category].label}</span>
              {" · "}
              {size === 0
                ? "Empty, so not public"
                : size === 1
                  ? "1 work"
                  : `${size} works`}
            </span>
          </Link>
          <DeleteCollectionButton collectionId={id} />
        </li>
      ))}
    </ul>
  );
}
