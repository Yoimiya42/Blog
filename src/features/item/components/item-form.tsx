"use client";

import {
  Ban,
  BookOpen,
  Bookmark,
  Check,
  Clapperboard,
  Coffee,
  Flame,
  Gamepad2,
  LoaderCircle,
  LogOut,
  Music,
  Piano,
  Play,
  Save,
  Sparkles,
  Trash2,
  Tv,
  Video,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { LocalCopyDialog } from "@/components/layout/local-copy-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { TagPicker } from "@/components/ui/tag-picker";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  categoryOf,
  CONTENT_TYPES,
  contentTypes,
  lifeCategories,
  type ContentType,
} from "@/config/content-types";
import { isActionRedirect, isNetworkError } from "@/lib/local-copy";
import { WORK_SOURCES, type WorkKind, type WorkSource } from "@/lib/metadata";
import { uploadCover, type CoverUploadConfig } from "@/lib/upload-image";
import { useEarlyInput, useIsInteractive } from "@/lib/use-early-input";
import { useLocalCopy } from "@/lib/use-local-copy";

import { FACTS_BY_TYPE } from "../facts";
import { applyFill, untouchedFields, type ItemFill } from "../fill";
import {
  BLANK_FACTS,
  ITEM_CREATOR_MAX_LENGTH,
  ITEM_RECOMMENDATION_MAX_LENGTH,
  ITEM_SCORES,
  ITEM_STATUS_LABELS,
  ITEM_STATUSES,
  ITEM_TITLE_MAX_LENGTH,
  ORIGINAL_LANGUAGES,
  FACT_MAX_LENGTH,
  LONG_RUNNING_LABELS,
  type ItemField,
  type ItemInput,
  type ItemStatus,
  type ItemWork,
  type FactField,
} from "../schema";
import {
  createItemAction,
  updateItemAction,
  type ItemFormState,
} from "../server/item.actions";
import type { PickResult } from "../server/item.service";
import {
  addRow,
  rowsForStatus,
  today,
  toExperienceInputs,
  toRows,
} from "../viewing-rows";
import { CoverField, type CoverChoice } from "./cover-field";
import { Field, FieldError, TextField, type ControlProps } from "./fields";
import {
  draftText,
  isDraftStored,
  itemCopyKey,
  isItemDraft,
  toDraft,
  type ItemDraft,
} from "./item-local-copy";
import { ViewingFields } from "./viewing-fields";
import { WorkFinder } from "./work-finder";

const INITIAL_STATE: ItemFormState = { fieldErrors: {} };
const NOT_SENT = "Not sent. The entry is kept on this device: save again.";

const TYPE_ICONS: Record<ContentType, LucideIcon> = {
  FILM: Clapperboard,
  SERIES: Tv,
  DOCUMENTARY: Video,
  ANIME: Sparkles,
  BOOK: BookOpen,
  GAME: Gamepad2,
  SONG: Music,
  CLASSICAL: Piano,
};

/** Where an entry of a type is searched. */
function kindOf(type: string): WorkKind {
  if (type === "CLASSICAL") return "SONG";
  return ["ANIME", "BOOK", "GAME", "SONG"].includes(type)
    ? (type as WorkKind)
    : "SCREEN";
}

const STATUS_ICONS: Record<ItemStatus, LucideIcon> = {
  WISHLIST: Bookmark,
  DOING: Play,
  DONE: Check,
  DROPPED: Ban,
};

const FACT_LABELS: Record<FactField, { label: string; hint?: string }> = {
  country: { label: "Country", hint: "The main one first" },
  cast: { label: "Cast" },
  pages: { label: "Pages" },
  length: { label: "Length", hint: "Such as 5:12" },
  nickname: { label: "Familiar name", hint: "Such as 月光" },
  catalogue: {
    label: "Catalogue numbers",
    hint: "Such as Op. 27 No. 2",
  },
  movement: { label: "Movement or piece" },
  performers: { label: "Performers" },
};

const LONG_RUNNING_ICONS: Record<keyof typeof LONG_RUNNING_LABELS, LucideIcon> =
  {
    MAIN: Flame,
    CASUAL: Coffee,
    DONE: LogOut,
    WISHLIST: Bookmark,
  };

const LONG_RUNNING_STATES = Object.keys(
  LONG_RUNNING_LABELS,
) as (keyof typeof LONG_RUNNING_LABELS)[];

const isLongRunningGame = ({ type, pace }: Pick<ItemInput, "type" | "pace">) =>
  type === "GAME" && pace !== "";

const BLANK: ItemInput = {
  type: "FILM",
  title: "",
  originalTitle: "",
  originalLanguage: "",
  creator: "",
  year: "",
  // Most entries are written after watching.
  status: "DONE",
  pace: "",
  score: "",
  hours: "",
  ...BLANK_FACTS,
  recommendation: "",
  tags: "",
  experiences: [],
};

/** A new entry starts as a film only until a work says otherwise. */
function initialFill(isNew: boolean): Partial<ItemFill> {
  return isNew ? { type: BLANK.type } : {};
}

function createKeys(): () => string {
  let next = 0;
  return () => String(next++);
}

/**
 * Entry form (FR-ADMIN-12). Every field is controlled: React resets the
 * others after an action, and a refused save must keep what was typed.
 */
export function ItemForm({
  item,
  tagSuggestions,
  tagLimit,
  coverUpload,
}: {
  /** Absent for a new entry. */
  item?: {
    id: string;
    version: string;
    values: ItemInput;
    work: ItemWork | null;
    /** Address of the stored cover. Null for none, or for a deleted one. */
    coverUrl: string | null;
  };
  coverUpload: CoverUploadConfig;
  tagSuggestions: readonly string[];
  tagLimit: number;
}) {
  const action = item ? updateItemAction.bind(null, item.id) : createItemAction;
  const [stored] = useState(item?.values ?? BLANK);
  // A counter in state, never set: the keys must match the server's HTML.
  const [newKey] = useState(createKeys);
  const [storedRows] = useState(() =>
    toRows(
      stored.experiences,
      stored.status,
      newKey,
      isLongRunningGame(stored),
    ),
  );
  const [allRows, setRows] = useState(storedRows);
  const [cover, setCover] = useState<CoverChoice>({ kind: "keep" });
  const uploaded = useRef<{ file: File; mediaId: string } | null>(null);
  // Errors name a viewing by its place in the save, and rows can move after it.
  const submittedKeys = useRef<string[]>([]);
  const [values, setValues] = useState(stored);
  const [work, setWork] = useState(item?.work ?? null);
  const [workChange, setWorkChange] = useState<"keep" | "pick" | "remove">(
    "keep",
  );
  const [filled, setFilled] = useState(() => initialFill(!item));
  const [kind, setKind] = useState(() => kindOf(stored.type));
  const interactive = useIsInteractive();
  const form = useRef<HTMLFormElement>(null);
  const category = categoryOf(values.type as ContentType);

  // A song asks for no date: only what the owner added counts.
  const rows =
    category === "music" ? allRows.filter((row) => !row.isOffered) : allRows;

  const set = (field: ItemField) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const isLongRunning = isLongRunningGame(values);
  const isClassical = values.type === "CLASSICAL";

  function changeStatus(status: string, pace = values.pace) {
    setValues((current) => ({ ...current, status, pace }));
    setRows((current) =>
      rowsForStatus(
        current,
        status,
        newKey,
        isLongRunningGame({ type: values.type, pace }),
      ),
    );
  }

  /** One choice for the owner; the status and the pace are stored apart. */
  function changeState(state: string) {
    if (state === "MAIN" || state === "CASUAL") changeStatus("DOING", state);
    else changeStatus(state);
  }

  function changeLongRunning(on: boolean) {
    const status = on && values.status !== "WISHLIST" ? "DOING" : values.status;
    changeStatus(status, on ? "MAIN" : "");
  }

  /** The type follows the search until the owner or a work decides it. */
  function changeKind(next: WorkKind) {
    setKind(next);
    if (work || values.type !== filled.type) return;
    const type = next === "SCREEN" ? "FILM" : next;
    set("type")(type);
    setFilled((current) => ({ ...current, type }));
  }

  function pick(result: Extract<PickResult, { ok: true }>) {
    const next = applyFill(
      latest.current.values,
      result.fill,
      latest.current.filled,
    );
    setValues(next.values);
    setFilled(next.filled);
    setWork(result.work);
    setWorkChange("pick");
  }

  const version = item?.version ?? "";

  function restore(draft: ItemDraft) {
    const restoredValues = { ...stored, ...draft.values };
    setValues(restoredValues);
    setKind(kindOf(restoredValues.type));
    setRows(draft.rows.map((row) => ({ ...row, key: newKey() })));
    // An untouched link is the server's to tell.
    if (draft.workChange !== "keep") setWork(draft.work);
    setWorkChange(draft.workChange);
    setFilled(draft.filled);
    if (draft.cover === "fetch" || draft.cover === "remove") {
      setCover({ kind: draft.cover });
    }
  }

  function discard() {
    setValues(stored);
    setKind(kindOf(stored.type));
    setRows(storedRows);
    setWork(item?.work ?? null);
    setWorkChange("keep");
    setFilled(initialFill(!item));
    setCover({ kind: "keep" });
    copy.forgetRestored();
  }

  // The answer to a pick arrives later; the owner may have typed meanwhile.
  const latest = useRef({ values, filled });
  useEffect(() => {
    latest.current = { values, filled };
  }, [values, filled]);

  const draft = toDraft({
    values,
    rows: allRows,
    work,
    workChange,
    filled,
    cover,
  });
  const isStored = (tested: ItemDraft, isNewer: boolean) =>
    isDraftStored(
      tested,
      { values: stored, work: item?.work ?? null },
      storedRows,
      isNewer,
    );
  const copy = useLocalCopy({
    copyKey: itemCopyKey(item?.id),
    version,
    draft,
    isDraft: isItemDraft,
    isStored,
    onRestore: restore,
  });

  const [state, formAction, pending] = useActionState(
    async (previous: ItemFormState, formData: FormData) => {
      submittedKeys.current = rows.map((row) => row.key);
      if (cover.kind === "upload") {
        // Kept across a refused save, so the file is sent once.
        if (uploaded.current?.file !== cover.file) {
          const result = await uploadCover(
            coverUpload,
            cover.file,
            String(formData.get("title")).trim(),
          );
          if (!result.ok) {
            return {
              fieldErrors: {},
              formError: `Not saved. Cover: ${result.message}`,
            };
          }
          uploaded.current = { file: cover.file, mediaId: result.mediaId };
        }
        formData.set("coverId", uploaded.current.mediaId);
      }
      try {
        // A save redirects: without a state, or by rejecting.
        const next = (await action(previous, formData)) as
          ItemFormState | undefined;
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

  function removeWork() {
    setWork(null);
    // Without a work there is nothing to fetch a cover from.
    setCover((current) =>
      current.kind === "fetch" ? { kind: "keep" } : current,
    );
    setWorkChange(item?.work ? "remove" : "keep");
  }

  useEffect(() => {
    // The field may be off screen on a phone.
    const invalid = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    invalid?.scrollIntoView({ block: "center" });
    invalid?.focus({ preventScroll: true });
  }, [state]);

  return (
    <>
      <LocalCopyDialog
        device={
          copy.choice && {
            at: copy.choice.at,
            text: draftText(copy.choice.data.values),
          }
        }
        onUseDevice={copy.useDevice}
        onUseServer={copy.useServer}
        server={{ at: Number(version), text: draftText(stored) }}
      />
      {copy.restored ? (
        <div
          className="mt-4 flex items-center justify-between gap-3 rounded-card border border-border bg-card py-2 pr-2 pl-4 text-sm"
          role="status"
        >
          <p>
            Unsaved entry restored.
            {copy.restored.cover === "upload"
              ? " Choose the cover file again."
              : ""}
          </p>
          <Button onClick={discard} size="sm" type="button" variant="outline">
            <Trash2 aria-hidden />
            Discard
          </Button>
        </div>
      ) : null}
      <WorkFinder
        isDirty={() => !isStored(draft, false)}
        isNew={!item}
        itemId={item?.id ?? null}
        kind={kind}
        onKind={changeKind}
        onPick={pick}
        onRemove={removeWork}
        onTypeByHand={(title) => {
          if (values.title === "") set("title")(title);
          form.current
            ?.querySelector<HTMLInputElement>('[name="title"]')
            ?.focus();
        }}
        work={work}
      />
      <form action={formAction} autoComplete="off" ref={form}>
        {item ? (
          <input name="version" type="hidden" value={item.version} />
        ) : null}
        <input name="work" type="hidden" value={workChange} />
        <input name="cover" type="hidden" value={cover.kind} />
        <input
          name="experiences"
          type="hidden"
          value={JSON.stringify(toExperienceInputs(rows))}
        />
        {workChange === "pick" && work ? (
          <WorkFields
            filled={untouchedFields(values, filled).join(",")}
            source={work.source}
            workId={work.externalId}
          />
        ) : null}

        <Card heading="Work">
          <ChoiceField
            columns="grid-cols-2 sm:grid-cols-4"
            error={errors.type}
            label="Type"
            name="type"
            onChange={(value) => value && set("type")(value)}
            options={CONTENT_TYPES.map((type) => ({
              value: type,
              label: contentTypes[type].adminLabel,
              icon: TYPE_ICONS[type],
            }))}
            value={values.type}
          />
          <TextField
            error={errors.title}
            hint={isClassical ? "The Chinese name of the work" : undefined}
            label={isClassical ? "Work" : "Title"}
            maxLength={ITEM_TITLE_MAX_LENGTH}
            name="title"
            onText={set("title")}
            value={values.title}
          />
          <div className="grid gap-4 sm:grid-cols-[1fr_13rem]">
            <TextField
              error={errors.originalTitle}
              label={isClassical ? "Name of the track" : "Original title"}
              maxLength={ITEM_TITLE_MAX_LENGTH}
              name="originalTitle"
              onText={set("originalTitle")}
              value={values.originalTitle}
            />
            <Field
              error={errors.originalLanguage}
              label="Original language"
              name="originalLanguage"
            >
              {(props) => (
                <NativeSelect
                  {...props}
                  onChange={(event) =>
                    set("originalLanguage")(event.target.value)
                  }
                  value={values.originalLanguage}
                >
                  <option value="">Not set</option>
                  {Object.entries(ORIGINAL_LANGUAGES).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-4 sm:grid-cols-[1fr_13rem]">
            <TextField
              error={errors.creator}
              label={isClassical ? "Composer" : "Creator"}
              maxLength={ITEM_CREATOR_MAX_LENGTH}
              name="creator"
              onText={set("creator")}
              value={values.creator}
            />
            <TextField
              error={errors.year}
              hint={
                category === "books"
                  ? "First published"
                  : isClassical
                    ? "Composed"
                    : undefined
              }
              inputMode="numeric"
              label="Year"
              maxLength={4}
              name="year"
              onText={set("year")}
              value={values.year}
            />
          </div>
          {FACTS_BY_TYPE[values.type as ContentType].map((field) => (
            <TextField
              error={errors[field]}
              hint={FACT_LABELS[field].hint}
              inputMode={field === "pages" ? "numeric" : undefined}
              key={field}
              label={FACT_LABELS[field].label}
              maxLength={FACT_MAX_LENGTH}
              name={field}
              onText={set(field)}
              value={values[field]}
            />
          ))}
          <CoverField
            choice={cover}
            current={item?.coverUrl ?? null}
            isNewWork={workChange === "pick"}
            onChange={setCover}
            sourceName={
              work && WORK_SOURCES[work.source].hasCovers
                ? WORK_SOURCES[work.source].name
                : null
            }
          />
        </Card>

        <Card heading="Your record">
          {category === "games" ? (
            <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
              <span>
                Long-running
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  A game without an end
                </span>
              </span>
              <Switch
                checked={isLongRunning}
                disabled={!interactive}
                onCheckedChange={changeLongRunning}
              />
            </label>
          ) : null}
          <input name="pace" type="hidden" value={values.pace} />
          <ChoiceField
            columns="grid-cols-2 sm:grid-cols-4"
            error={errors.status ?? errors.pace}
            label="Status"
            name="status"
            onChange={(value) => value && changeState(value)}
            options={
              isLongRunning
                ? LONG_RUNNING_STATES.map((state) => ({
                    value: state,
                    label: LONG_RUNNING_LABELS[state],
                    icon: LONG_RUNNING_ICONS[state],
                  }))
                : ITEM_STATUSES.map((status) => ({
                    value: status,
                    label: ITEM_STATUS_LABELS[status],
                    icon: STATUS_ICONS[status],
                  }))
            }
            sent={values.status}
            value={
              isLongRunning && values.status === "DOING"
                ? values.pace
                : values.status
            }
          />
          <ChoiceField
            columns="grid-cols-5 sm:grid-cols-10"
            error={errors.score}
            hint="Tap the score again to clear it."
            label="Score"
            name="score"
            onChange={set("score")}
            options={ITEM_SCORES.map((score) => ({
              value: String(score),
              label: String(score),
            }))}
            value={values.score}
          />
          <ViewingFields
            error={errors.experiences}
            errorOf={(row, field) =>
              errors[
                `experiences.${submittedKeys.current.indexOf(row.key)}.${field}`
              ]
            }
            onAdd={() =>
              setRows((current) =>
                addRow(current, values.status, today(), newKey, isLongRunning),
              )
            }
            onChange={(key, field, text) =>
              setRows((current) =>
                current.map((row) =>
                  row.key === key ? { ...row, [field]: text } : row,
                ),
              )
            }
            onRemove={(key) =>
              setRows((current) => current.filter((row) => row.key !== key))
            }
            isLongRunning={isLongRunning}
            noun={
              isLongRunning ? "period" : lifeCategories[category].admin.time
            }
            rows={rows}
          />
          {category === "games" ? (
            <TextField
              error={errors.hours}
              hint="Extra data. It never ranks a game."
              inputMode="numeric"
              label="Hours played"
              maxLength={5}
              name="hours"
              onText={set("hours")}
              value={values.hours}
            />
          ) : null}
          <Field
            error={errors.recommendation}
            label="Recommendation"
            name="recommendation"
          >
            {(props) => (
              <RecommendationInput
                {...props}
                onText={set("recommendation")}
                // Stored text waits for React, which would put it back over
                // anything typed earlier.
                readOnly={stored.recommendation !== "" && !interactive}
                value={values.recommendation}
              />
            )}
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium">Tags</p>
            <input name="tags" type="hidden" value={values.tags} />
            <TagPicker
              describedBy={errors.tags ? "item-tags-error" : undefined}
              invalid={errors.tags ? true : undefined}
              limit={tagLimit}
              onChange={set("tags")}
              suggestions={tagSuggestions}
              value={values.tags}
            />
            <FieldError id="item-tags-error" message={errors.tags} />
          </div>
        </Card>

        {/* Within reach of the thumb; the tab bar is hidden on this page. */}
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:flex md:justify-end md:border-0 md:bg-transparent md:p-0">
          {state.formError ? (
            <p
              className="mb-2 text-sm text-destructive md:mr-4 md:mb-0 md:self-center"
              role="alert"
            >
              {state.formError}
              {state.listedId ? (
                <Link
                  className="ml-1 underline underline-offset-4"
                  href={`/admin/life/${state.listedId}`}
                >
                  Open it
                </Link>
              ) : null}
            </p>
          ) : null}
          <Button className="w-full md:w-auto" disabled={pending} type="submit">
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

/** The picked work, by source and id. The server asks for the rest itself. */
function WorkFields({
  source,
  workId,
  filled,
}: {
  source: WorkSource;
  workId: string;
  filled: string;
}) {
  return (
    <>
      <input name="workSource" type="hidden" value={source} />
      <input name="workId" type="hidden" value={workId} />
      <input name="filled" type="hidden" value={filled} />
    </>
  );
}

function Card({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-card border border-border bg-card p-4 sm:p-5">
      <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {heading}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function RecommendationInput({
  onText,
  ...props
}: ControlProps & {
  onText: (value: string) => void;
  readOnly: boolean;
  value: string;
}) {
  const field = useEarlyInput<HTMLTextAreaElement>(onText);

  return (
    <Textarea
      {...props}
      maxLength={ITEM_RECOMMENDATION_MAX_LENGTH}
      onChange={(event) => onText(event.target.value)}
      ref={field}
    />
  );
}

/** One choice out of a few, each a single tap. Blank when none is chosen. */
function ChoiceField({
  name,
  label,
  hint,
  error,
  columns,
  options,
  value,
  sent = value,
  onChange,
}: {
  name: ItemField;
  label: string;
  hint?: string;
  error?: string;
  columns: string;
  options: { value: string; label: string; icon?: LucideIcon }[];
  value: string;
  /** What the form sends, when it is not the choice itself. */
  sent?: string;
  onChange: (value: string) => void;
}) {
  const id = `item-${name}`;

  return (
    <div>
      <p className="mb-1.5 text-sm leading-none font-medium" id={`${id}-label`}>
        {label}
      </p>
      <input name={name} type="hidden" value={sent} />
      <ToggleGroup
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        aria-labelledby={`${id}-label`}
        className={columns}
        onValueChange={onChange}
        type="single"
        value={value}
      >
        {options.map(({ value: option, label: text, icon: Icon }) => (
          <ToggleGroupItem key={option} value={option}>
            {Icon ? <Icon aria-hidden /> : null}
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {hint && !error ? (
        <p className="mt-1.5 text-xs text-muted-foreground" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
