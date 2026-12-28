"use client";

import {
  BookOpen,
  Clapperboard,
  Gamepad2,
  LoaderCircle,
  Music,
  Save,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";

import { LocalCopyDialog } from "@/components/layout/local-copy-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  categoryOf,
  LIFE_CATEGORIES,
  lifeCategories,
  type LifeCategory,
} from "@/config/content-types";
import { isActionRedirect, isNetworkError } from "@/lib/local-copy";
import { useIsInteractive } from "@/lib/use-early-input";
import { useLocalCopy } from "@/lib/use-local-copy";

import {
  COLLECTION_DESCRIPTION_MAX_LENGTH,
  COLLECTION_ENTRIES_MAX,
  COLLECTION_TITLE_MAX_LENGTH,
  type CollectionInput,
  type CollectionWork,
} from "../collection-schema";
import {
  createCollectionAction,
  updateCollectionAction,
  type CollectionFormState,
} from "../server/collection.actions";
import { CollectionEntries } from "./collection-entries";
import {
  collectionCopyKey,
  isCollectionDraft,
  isSameCollection,
} from "./collection-local-copy";
import { FieldError, TextField } from "./fields";
import { SongPaste } from "./song-paste";
import { WorkPicker } from "./work-picker";

const INITIAL_STATE: CollectionFormState = { fieldErrors: {} };
const NOT_SENT = "Not sent. The collection is kept on this device: save again.";

const CATEGORY_ICONS: Record<LifeCategory, LucideIcon> = {
  movies: Clapperboard,
  books: BookOpen,
  games: Gamepad2,
  music: Music,
};

const BLANK: CollectionInput = {
  category: "movies",
  title: "",
  description: "",
  ranked: true,
  entries: [],
};

const copyText = ({ title, entries }: CollectionInput) =>
  `${title} · ${entries.length} works`;

/** Collection editor (FR-ADMIN-34). */
export function CollectionForm({
  collection,
  works,
}: {
  /** Absent for a new collection. */
  collection?: { id: string; version: string; values: CollectionInput };
  /** Every live entry of the life list. */
  works: CollectionWork[];
}) {
  const [stored] = useState(collection?.values ?? BLANK);
  const [values, setValues] = useState(stored);
  const interactive = useIsInteractive();
  const form = useRef<HTMLFormElement>(null);
  // Errors name a work by its place in the save, and works can move after it.
  const submitted = useRef<string[]>([]);
  const version = collection?.version ?? "";
  // Songs pasted since the page was sent.
  const [pasted, setPasted] = useState<CollectionWork[]>([]);
  const byId = useMemo(
    () => new Map([...works, ...pasted].map((work) => [work.id, work])),
    [pasted, works],
  );
  const isFull = values.entries.length >= COLLECTION_ENTRIES_MAX;
  const change = (patch: Partial<CollectionInput>) =>
    setValues((current) => ({ ...current, ...patch }));

  const copy = useLocalCopy({
    copyKey: collectionCopyKey(collection?.id),
    version,
    draft: values,
    isDraft: isCollectionDraft,
    isStored: (draft) => isSameCollection(draft, stored),
    onRestore: setValues,
  });

  const action = collection
    ? updateCollectionAction.bind(null, collection.id)
    : createCollectionAction;
  const [state, formAction, pending] = useActionState(
    async (previous: CollectionFormState, formData: FormData) => {
      submitted.current = values.entries.map(({ itemId }) => itemId);
      try {
        // A save redirects: without a state, or by rejecting.
        const next = (await action(previous, formData)) as
          CollectionFormState | undefined;
        if (next) return next;
        copy.clear();
        return previous;
      } catch (error) {
        if (isActionRedirect(error)) copy.clear();
        // Rethrown, a lost connection would replace the page with an error.
        if (!isNetworkError(error)) throw error;
        return { fieldErrors: {}, formError: NOT_SENT };
      }
    },
    INITIAL_STATE,
  );
  const errors = state.fieldErrors;

  useEffect(() => {
    // The field may be off screen on a phone.
    const invalid = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    invalid?.scrollIntoView({ block: "center" });
    invalid?.focus({ preventScroll: true });
  }, [state]);

  /** Puts songs at the end, in their order. Returns how many did not fit. */
  function addSongs(songs: CollectionWork[]): number {
    const has = new Set(values.entries.map(({ itemId }) => itemId));
    const fresh = songs.filter(({ id }) => !has.has(id));
    const room = COLLECTION_ENTRIES_MAX - values.entries.length;
    setPasted((current) => [...current, ...songs]);
    change({
      entries: [
        ...values.entries,
        ...fresh.slice(0, room).map(({ id }) => ({ itemId: id, note: "" })),
      ],
    });
    return Math.max(0, fresh.length - room);
  }

  const chosen = new Set(values.entries.map(({ itemId }) => itemId));
  const addable = [...byId.values()].filter(
    (work) => categoryOf(work.type) === values.category && !chosen.has(work.id),
  );

  return (
    <>
      <LocalCopyDialog
        device={
          copy.choice && {
            at: copy.choice.at,
            text: copyText(copy.choice.data),
          }
        }
        onUseDevice={copy.useDevice}
        onUseServer={copy.useServer}
        server={{ at: Number(version), text: copyText(stored) }}
      />
      {copy.restored ? (
        <div
          className="mt-4 flex items-center justify-between gap-3 rounded-card border border-border bg-card py-2 pr-2 pl-4 text-sm"
          role="status"
        >
          <p>Unsaved collection restored.</p>
          <Button
            onClick={() => {
              setValues(stored);
              copy.forgetRestored();
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <Trash2 aria-hidden />
            Discard
          </Button>
        </div>
      ) : null}

      <form
        action={formAction}
        autoComplete="off"
        // Enter in a note must not save half a collection.
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            event.target instanceof HTMLInputElement
          ) {
            event.preventDefault();
          }
        }}
        ref={form}
      >
        {collection ? (
          <input name="version" type="hidden" value={version} />
        ) : null}
        <input name="category" type="hidden" value={values.category} />
        <input name="ranked" type="hidden" value={values.ranked ? "1" : ""} />
        <input
          name="entries"
          type="hidden"
          value={JSON.stringify(values.entries)}
        />

        <section className="mt-6 space-y-4 rounded-card border border-border bg-card p-4 sm:p-5">
          <TextField
            error={errors.title}
            label="Title"
            maxLength={COLLECTION_TITLE_MAX_LENGTH}
            name="title"
            onText={(title) => change({ title })}
            value={values.title}
          />
          <TextField
            error={errors.description}
            hint="Shown under the title."
            label="Description"
            maxLength={COLLECTION_DESCRIPTION_MAX_LENGTH}
            name="description"
            onText={(description) => change({ description })}
            value={values.description}
          />
          <div>
            <p
              className="mb-1.5 text-sm leading-none font-medium"
              id="category"
            >
              Category
            </p>
            <ToggleGroup
              aria-describedby="category-hint"
              aria-labelledby="category"
              className="grid-cols-2 sm:grid-cols-4"
              // Every work belongs to the category.
              disabled={values.entries.length > 0}
              onValueChange={(category) => category && change({ category })}
              type="single"
              value={values.category}
            >
              {LIFE_CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category];
                return (
                  <ToggleGroupItem key={category} value={category}>
                    <Icon aria-hidden />
                    <span lang="zh-Hans">{lifeCategories[category].label}</span>
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
            <p
              className="mt-1.5 text-xs text-muted-foreground"
              id="category-hint"
            >
              {values.entries.length > 0
                ? "Remove the works to change it."
                : "All works come from one category."}
            </p>
            <FieldError id="category-error" message={errors.category} />
          </div>
          <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
            Show numbers
            <Switch
              checked={values.ranked}
              disabled={!interactive}
              onCheckedChange={(ranked) => change({ ranked })}
            />
          </label>
        </section>

        <section className="mt-6 rounded-card border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Works{" "}
              <span className="tabular-nums">{values.entries.length}</span>
            </h2>
            <div className="flex flex-wrap justify-end gap-2">
              {values.category === "music" ? (
                <SongPaste
                  disabled={!interactive || isFull}
                  onSongs={addSongs}
                />
              ) : null}
              <WorkPicker
                disabled={!interactive || isFull}
                onAdd={(itemId) =>
                  setValues((current) => ({
                    ...current,
                    entries: [...current.entries, { itemId, note: "" }],
                  }))
                }
                works={addable}
              />
            </div>
          </div>
          <FieldError id="entries-error" message={errors.entries} />
          <div className="mt-2">
            <CollectionEntries
              entries={values.entries}
              errorOf={(itemId) =>
                errors[`entries.${submitted.current.indexOf(itemId)}.note`]
              }
              onChange={(entries) => change({ entries })}
              ranked={values.ranked}
              works={byId}
            />
          </div>
        </section>

        {/* Within reach of the thumb, as in the entry form. */}
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:flex md:justify-end md:border-0 md:bg-transparent md:p-0">
          {state.formError ? (
            <p
              className="mb-2 text-sm text-destructive md:mr-4 md:mb-0 md:self-center"
              role="alert"
            >
              {state.formError}
            </p>
          ) : null}
          <Button
            className="w-full md:w-auto"
            disabled={!interactive || pending}
            type="submit"
          >
            {pending ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Save aria-hidden />
            )}
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </>
  );
}
