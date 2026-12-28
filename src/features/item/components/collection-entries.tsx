"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  COLLECTION_NOTE_MAX_LENGTH,
  type CollectionEntry,
  type CollectionWork,
} from "../collection-schema";
import { FieldError } from "./fields";
import { workFacts } from "./work-picker";

type Step = -1 | 1;

/**
 * The works of a collection in order (FR-ADMIN-34). Buttons move them, on a
 * phone and with the keyboard alike.
 */
export function CollectionEntries({
  entries,
  works,
  ranked,
  errorOf,
  onChange,
}: {
  entries: readonly CollectionEntry[];
  /** Every live entry by id. */
  works: ReadonlyMap<string, CollectionWork>;
  ranked: boolean;
  errorOf: (itemId: string) => string | undefined;
  onChange: (entries: CollectionEntry[]) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [moved, setMoved] = useState<{ itemId: string; step: Step } | null>(
    null,
  );
  const [status, setStatus] = useState("");

  // Moving a row takes the focus off its button. At an end that button is
  // disabled, so the other one takes over.
  useEffect(() => {
    if (!moved) return;
    const row = list.current?.querySelector(`[data-work="${moved.itemId}"]`);
    const buttons = [-1, 1].map((step) =>
      row?.querySelector<HTMLButtonElement>(`[data-step="${step}"]`),
    );
    const [same, other] = moved.step === -1 ? buttons : buttons.reverse();
    (same?.disabled ? other : same)?.focus();
  }, [moved]);

  function move(index: number, step: Step) {
    const next = [...entries];
    const [entry] = next.splice(index, 1);
    next.splice(index + step, 0, entry);
    onChange(next);
    setMoved({ itemId: entry.itemId, step });
    setStatus(
      `${works.get(entry.itemId)?.title}: ${index + step + 1} of ${entries.length}`,
    );
  }

  return (
    <>
      <p className="sr-only" role="status">
        {status}
      </p>
      {entries.length > 0 ? (
        <ol className="divide-y divide-border" ref={list}>
          {entries.map(({ itemId, note }, index) => {
            const work = works.get(itemId);
            const title = work?.title ?? "Deleted entry";
            const error = errorOf(itemId);
            const errorId = `note-${itemId}-error`;

            return (
              <li className="py-3" data-work={itemId} key={itemId}>
                <div className="flex items-center gap-1">
                  <span className="w-7 shrink-0 text-sm text-muted-foreground tabular-nums">
                    {ranked ? index + 1 : "•"}
                  </span>
                  <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {title}
                    <span className="block text-xs text-muted-foreground">
                      {work ? workFacts(work) : "Goes when you save."}
                    </span>
                  </p>
                  <Button
                    aria-label={`Move ${title} up`}
                    className="size-11"
                    data-step={-1}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    size="icon"
                    title="Move up"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    aria-label={`Move ${title} down`}
                    className="size-11"
                    data-step={1}
                    disabled={index === entries.length - 1}
                    onClick={() => move(index, 1)}
                    size="icon"
                    title="Move down"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    aria-label={`Remove ${title}`}
                    className="size-11 text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      onChange(entries.filter((one) => one.itemId !== itemId))
                    }
                    size="icon"
                    title="Remove from the collection"
                    type="button"
                    variant="ghost"
                  >
                    <X aria-hidden />
                  </Button>
                </div>
                <div className="mt-2 pl-8">
                  <Input
                    aria-describedby={error ? errorId : undefined}
                    aria-invalid={error ? true : undefined}
                    aria-label={`Note on ${title}`}
                    maxLength={COLLECTION_NOTE_MAX_LENGTH}
                    onChange={(event) =>
                      onChange(
                        entries.map((one) =>
                          one.itemId === itemId
                            ? { ...one, note: event.target.value }
                            : one,
                        ),
                      )
                    }
                    placeholder="A line on why it is here"
                    value={note}
                  />
                  <FieldError id={errorId} message={error} />
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
    </>
  );
}
