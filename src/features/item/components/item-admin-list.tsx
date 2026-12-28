import { ChevronLeft, ChevronRight, Search, Star, X } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  categoryOf,
  contentTypes,
  lifeCategories,
} from "@/config/content-types";

import {
  ITEM_STATUS_LABELS,
  ITEM_TITLE_MAX_LENGTH,
  LONG_RUNNING_LABELS,
  timesSeen,
  type Item,
} from "../schema";
import type { ItemPage } from "../server/item.service";
import { AddViewingButton } from "./add-viewing-button";
import { DeleteItemButton } from "./delete-item-button";

const LIST_PATH = "/admin/life";

function pageHref(query: string, page: number): string {
  const params = new URLSearchParams();
  if (query !== "") params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();

  return search === "" ? LIST_PATH : `${LIST_PATH}?${search}`;
}

function stateLabel({ pace, status }: Item): string {
  if (pace === null || status === "DROPPED") return ITEM_STATUS_LABELS[status];
  return LONG_RUNNING_LABELS[status === "DOING" ? pace : status];
}

function facts(item: Item): string {
  const [latest] = item.experiences;
  const times = timesSeen(item);

  return [
    contentTypes[item.type].adminLabel,
    item.year,
    stateLabel(item),
    latest?.finishedOn ?? latest?.startedOn,
    times > 1
      ? `${times} ${lifeCategories[categoryOf(item.type)].admin.time}s`
      : null,
  ]
    .filter((fact) => fact !== null && fact !== undefined)
    .join(" · ");
}

/** Owner list of entries, newest change first, with a title filter. */
export function ItemAdminList({ list }: { list: ItemPage }) {
  const { items, query, page, totalPages, total } = list;

  return (
    <div>
      <form action={LIST_PATH} className="flex gap-2" role="search">
        <Input
          aria-label="Find by title"
          // Remounts when the filter changes, so Clear also empties the field.
          defaultValue={query}
          key={query}
          maxLength={ITEM_TITLE_MAX_LENGTH}
          name="q"
          placeholder="Find by title"
          type="search"
        />
        <Button
          aria-label="Find"
          size="icon"
          title="Find"
          type="submit"
          variant="outline"
        >
          <Search />
        </Button>
        {query !== "" ? (
          <Link
            aria-label="Clear the filter"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            href={LIST_PATH}
            title="Clear the filter"
          >
            <X />
          </Link>
        ) : null}
      </form>

      <p className="mt-4 text-sm text-muted-foreground">
        {total === 0
          ? query === ""
            ? "No entries yet."
            : "No matches."
          : total === 1
            ? "1 entry"
            : `${total} entries`}
      </p>

      {items.length > 0 ? (
        <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-card">
          {items.map((item) => (
            <li className="flex items-center gap-2 p-2 pl-4" key={item.id}>
              <Link
                className="min-w-0 flex-1 rounded-control py-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                href={`${LIST_PATH}/${item.id}`}
              >
                <span className="block truncate font-medium">{item.title}</span>
                {item.originalTitle ? (
                  <span
                    className="block truncate text-sm text-muted-foreground"
                    lang={item.originalLanguage ?? undefined}
                  >
                    {item.originalTitle}
                  </span>
                ) : null}
                <span className="block truncate text-xs text-muted-foreground tabular-nums">
                  {facts(item)}
                </span>
              </Link>
              {item.score === null ? null : (
                <span className="flex shrink-0 items-center gap-1 text-sm font-medium tabular-nums">
                  <Star aria-hidden className="size-3.5 text-faint" />
                  <span className="sr-only">Score</span>
                  {item.score}
                </span>
              )}
              {/* The owner sets the status, never a date (ADR-0048). */}
              {item.status === "DONE" && item.pace === null ? (
                <AddViewingButton
                  itemId={item.id}
                  label={lifeCategories[categoryOf(item.type)].admin.again}
                />
              ) : null}
              <DeleteItemButton itemId={item.id} />
            </li>
          ))}
        </ul>
      ) : null}

      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="mt-4 flex items-center justify-between text-sm"
        >
          {page > 1 ? (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={pageHref(query, page - 1)}
            >
              <ChevronLeft />
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={pageHref(query, page + 1)}
            >
              Older
              <ChevronRight />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
