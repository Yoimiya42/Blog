"use client";

import { CalendarCheck, CalendarPlus, Trash2 } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import {
  ITEM_CITY_MAX_LENGTH,
  ITEM_EXPERIENCES_MAX,
  type ExperienceField,
} from "../schema";
import { today, type ViewingRow } from "../viewing-rows";
import { FieldError, TextField } from "./fields";

const DATE_LABELS = { startedOn: "Started", finishedOn: "Finished" };
const PERIOD_LABELS = { startedOn: "Joined", finishedOn: "Left" };

/** Every viewing of an entry, newest first (FR-LIFE-14). */
export function ViewingFields({
  rows,
  noun,
  isLongRunning,
  error,
  errorOf,
  onAdd,
  onChange,
  onRemove,
}: {
  rows: readonly ViewingRow[];
  /** What the category calls one time through a work. */
  noun: string;
  /** A long-running game is joined and left, not started and finished. */
  isLongRunning: boolean;
  error?: string;
  errorOf: (row: ViewingRow, field: ExperienceField) => string | undefined;
  onAdd: () => void;
  onChange: (key: string, field: ExperienceField, text: string) => void;
  onRemove: (key: string) => void;
}) {
  const add = useRef<HTMLButtonElement>(null);
  // One offered row is the plain form; the owner has recorded nothing yet.
  const isPlain = rows.length === 1 && rows[0].isOffered;

  return (
    <div className="space-y-4">
      {rows.map((row, index) => {
        const name = `${noun[0].toUpperCase()}${noun.slice(1)} ${rows.length - index}`;

        return (
          <div
            aria-label={name}
            className={
              isPlain
                ? "space-y-4"
                : "space-y-4 rounded-control border border-border p-3"
            }
            key={row.key}
            role="group"
          >
            {isPlain ? null : (
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{name}</p>
                <Button
                  aria-label={`Delete ${name.toLowerCase()}`}
                  className="-my-1 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    onRemove(row.key);
                    // This button goes with its row.
                    add.current?.focus();
                  }}
                  size="icon-sm"
                  title="Delete, when you save"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            )}
            {row.dates.map((field) => (
              <div className="flex items-start gap-2" key={field}>
                <div className="min-w-0 flex-1">
                  <TextField
                    error={errorOf(row, field)}
                    hint="2025, 2025-10, or 2025-10-03"
                    inputMode="numeric"
                    label={(isLongRunning ? PERIOD_LABELS : DATE_LABELS)[field]}
                    maxLength={10}
                    name={`${field}-${row.key}`}
                    onText={(text) => onChange(row.key, field, text)}
                    value={row[field]}
                  />
                </div>
                <Button
                  className="mt-5"
                  onClick={() => onChange(row.key, field, today())}
                  type="button"
                  variant="outline"
                >
                  <CalendarCheck aria-hidden />
                  Today
                </Button>
              </div>
            ))}
            <TextField
              error={errorOf(row, "city")}
              label="City"
              maxLength={ITEM_CITY_MAX_LENGTH}
              name={`city-${row.key}`}
              onText={(text) => onChange(row.key, "city", text)}
              value={row.city}
            />
          </div>
        );
      })}
      <div>
        <Button
          disabled={rows.length >= ITEM_EXPERIENCES_MAX}
          onClick={onAdd}
          ref={add}
          size="sm"
          type="button"
          variant="outline"
        >
          <CalendarPlus aria-hidden />
          Add a {noun} today
        </Button>
        <FieldError id="item-experiences-error" message={error} />
      </div>
    </div>
  );
}
