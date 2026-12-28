"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import type { CollectionWork } from "../collection-schema";

/** Enough to choose from; typing narrows the rest. */
const SHOWN = 30;

/** Tells two works of one title apart. */
export function workFacts(work: CollectionWork): string {
  return [work.year, work.creator].filter((fact) => fact !== null).join(" · ");
}

function matches(work: CollectionWork, query: string): boolean {
  return [work.title, work.originalTitle, work.creator].some((text) =>
    text?.toLowerCase().includes(query),
  );
}

/** Adds entries of the life list. Stays open, to add several in a row. */
export function WorkPicker({
  works,
  disabled,
  onAdd,
}: {
  /** Entries that can still be added. */
  works: readonly CollectionWork[];
  disabled: boolean;
  onAdd: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const found = works.filter((work) => matches(work, wanted));

  return (
    <Popover
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      open={open}
    >
      <PopoverTrigger asChild>
        <Button disabled={disabled} type="button" variant="outline">
          <Plus aria-hidden />
          Add works
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(24rem,calc(100vw-2rem))] p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            onValueChange={setQuery}
            placeholder="Title or creator"
            value={query}
          />
          <CommandList className="pointer-coarse:max-h-[40dvh]">
            <CommandEmpty>
              {works.length === 0 ? "Nothing left to add." : "No matches."}
            </CommandEmpty>
            {found.slice(0, SHOWN).map((work) => (
              <CommandItem
                key={work.id}
                onSelect={() => {
                  onAdd(work.id);
                  setQuery("");
                }}
                value={work.id}
              >
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {work.title}
                  <span className="block text-xs text-muted-foreground">
                    {workFacts(work)}
                  </span>
                </span>
                <Plus aria-hidden />
              </CommandItem>
            ))}
          </CommandList>
          {found.length > SHOWN ? (
            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              {found.length - SHOWN} more. Type to narrow them.
            </p>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
