"use client";

import {
  Ban,
  Bookmark,
  CalendarCheck,
  Check,
  Clapperboard,
  LoaderCircle,
  Play,
  Save,
  Sparkles,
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
  type ComponentProps,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { TagPicker } from "@/components/ui/tag-picker";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CONTENT_TYPES,
  contentTypes,
  type ContentType,
} from "@/config/content-types";
import { isNetworkError } from "@/lib/local-copy";
import { WORK_SOURCES, type WorkSource } from "@/lib/metadata";
import { uploadCover, type CoverUploadConfig } from "@/lib/upload-image";
import { useEarlyInput, useIsInteractive } from "@/lib/use-early-input";

import { applyFill, untouchedFields, type ItemFill } from "../fill";
import {
  ITEM_CITY_MAX_LENGTH,
  ITEM_CREATOR_MAX_LENGTH,
  ITEM_RECOMMENDATION_MAX_LENGTH,
  ITEM_SCORES,
  ITEM_STATUS_LABELS,
  ITEM_STATUSES,
  ITEM_TITLE_MAX_LENGTH,
  ORIGINAL_LANGUAGES,
  type ItemInput,
  type ItemStatus,
  type ItemWork,
} from "../schema";
import {
  createItemAction,
  updateItemAction,
  type ItemFormState,
} from "../server/item.actions";
import type { PickResult } from "../server/item.service";
import { CoverField, type CoverChoice } from "./cover-field";
import { WorkFinder } from "./work-finder";

const INITIAL_STATE: ItemFormState = { fieldErrors: {} };
const NOT_SENT = "Not sent. Check the connection and save again.";

const TYPE_ICONS: Record<ContentType, LucideIcon> = {
  FILM: Clapperboard,
  SERIES: Tv,
  DOCUMENTARY: Video,
  ANIME: Sparkles,
};

const STATUS_ICONS: Record<ItemStatus, LucideIcon> = {
  WISHLIST: Bookmark,
  DOING: Play,
  DONE: Check,
  DROPPED: Ban,
};

type DateField = "startedOn" | "finishedOn";

const BLANK: ItemInput = {
  type: "FILM",
  title: "",
  originalTitle: "",
  originalLanguage: "",
  creator: "",
  year: "",
  // Most entries are written after watching.
  status: "DONE",
  score: "",
  recommendation: "",
  tags: "",
  startedOn: "",
  finishedOn: "",
  city: "",
};

/** The date a status asks for. A work still in progress has no finish. */
function askedDate(status: string): DateField | null {
  if (status === "WISHLIST") return null;
  return status === "DOING" ? "startedOn" : "finishedOn";
}

/** The asked date, plus any date that holds a value: none is ever hidden. */
function visibleDates(values: ItemInput): DateField[] {
  const asked = askedDate(values.status);

  return (["startedOn", "finishedOn"] as const).filter(
    (field) => field === asked || values[field] !== "",
  );
}

/** Today where the owner is, not in UTC. */
function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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
  const [cover, setCover] = useState<CoverChoice>({ kind: "keep" });
  const uploaded = useRef<{ file: File; mediaId: string } | null>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: ItemFormState, formData: FormData) => {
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
        return next ?? previous;
      } catch (error) {
        // Rethrown, a lost connection would replace the page with an error.
        if (!isNetworkError(error)) throw error;
        return { fieldErrors: {}, formError: NOT_SENT };
      }
    },
    INITIAL_STATE,
  );
  const [stored] = useState(item?.values ?? BLANK);
  const [values, setValues] = useState(stored);
  // Changes with the status only, so clearing a date does not remove its field.
  const [dates, setDates] = useState(() => visibleDates(stored));
  const [placeShown, setPlaceShown] = useState(
    stored.status !== "WISHLIST" || stored.city !== "",
  );
  const [work, setWork] = useState(item?.work ?? null);
  const [workChange, setWorkChange] = useState<"keep" | "pick" | "remove">(
    "keep",
  );
  // A new entry starts as a film only until a work says otherwise.
  const [filled, setFilled] = useState<Partial<ItemFill>>(
    item ? {} : { type: BLANK.type },
  );
  const interactive = useIsInteractive();
  const form = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors;

  const set = (field: keyof ItemInput) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  function changeStatus(status: string) {
    const next = { ...values, status };
    setValues(next);
    setDates(visibleDates(next));
    setPlaceShown(status !== "WISHLIST" || next.city !== "");
  }

  // The answer to a pick arrives later; the owner may have typed meanwhile.
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  }, [values]);

  function pick(result: Extract<PickResult, { ok: true }>) {
    const next = applyFill(latest.current, result.fill, filled);
    setValues(next.values);
    setFilled(next.filled);
    setWork(result.work);
    setWorkChange("pick");
  }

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
      <WorkFinder
        isAnime={values.type === "ANIME"}
        isDirty={() =>
          cover.kind !== "keep" ||
          JSON.stringify(latest.current) !== JSON.stringify(stored)
        }
        isNew={!item}
        itemId={item?.id ?? null}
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
            label="Title"
            maxLength={ITEM_TITLE_MAX_LENGTH}
            name="title"
            onText={set("title")}
            value={values.title}
          />
          <div className="grid gap-4 sm:grid-cols-[1fr_13rem]">
            <TextField
              error={errors.originalTitle}
              label="Original title"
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
              label="Creator"
              maxLength={ITEM_CREATOR_MAX_LENGTH}
              name="creator"
              onText={set("creator")}
              value={values.creator}
            />
            <TextField
              error={errors.year}
              inputMode="numeric"
              label="Year"
              maxLength={4}
              name="year"
              onText={set("year")}
              value={values.year}
            />
          </div>
          <CoverField
            choice={cover}
            current={item?.coverUrl ?? null}
            isNewWork={workChange === "pick"}
            onChange={setCover}
            sourceName={work ? WORK_SOURCES[work.source].name : null}
          />
        </Card>

        <Card heading="Your record">
          <ChoiceField
            columns="grid-cols-2 sm:grid-cols-4"
            error={errors.status}
            label="Status"
            name="status"
            onChange={(value) => value && changeStatus(value)}
            options={ITEM_STATUSES.map((status) => ({
              value: status,
              label: ITEM_STATUS_LABELS[status],
              icon: STATUS_ICONS[status],
            }))}
            value={values.status}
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
          {dates.map((field) => (
            <div className="flex items-start gap-2" key={field}>
              <div className="min-w-0 flex-1">
                <TextField
                  error={errors[field]}
                  hint="2025, 2025-10, or 2025-10-03"
                  inputMode="numeric"
                  label={field === "startedOn" ? "Started" : "Finished"}
                  maxLength={10}
                  name={field}
                  onText={set(field)}
                  value={values[field]}
                />
              </div>
              <Button
                className="mt-5"
                onClick={() => set(field)(today())}
                type="button"
                variant="outline"
              >
                <CalendarCheck aria-hidden />
                Today
              </Button>
            </div>
          ))}
          {placeShown ? (
            <TextField
              error={errors.city}
              label="City"
              maxLength={ITEM_CITY_MAX_LENGTH}
              name="city"
              onText={set("city")}
              value={values.city}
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

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="mt-1.5 text-sm text-destructive" id={id}>
      {message}
    </p>
  ) : null;
}

interface ControlProps {
  id: string;
  name: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

/** Ties a label, a hint, and an error to one control. */
function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: keyof ItemInput;
  label: string;
  hint?: string;
  error?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = `item-${name}`;

  return (
    <div>
      <label
        className="mb-1.5 block text-sm leading-none font-medium"
        htmlFor={id}
      >
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error
          ? `${id}-error`
          : hint
            ? `${id}-hint`
            : undefined,
      })}
      {hint && !error ? (
        <p className="mt-1.5 text-xs text-muted-foreground" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function TextField({
  name,
  label,
  hint,
  error,
  onText,
  ...input
}: {
  name: keyof ItemInput;
  label: string;
  hint?: string;
  error?: string;
  onText: (value: string) => void;
} & Pick<ComponentProps<"input">, "inputMode" | "maxLength" | "value">) {
  const field = useEarlyInput<HTMLInputElement>(onText);

  return (
    <Field error={error} hint={hint} label={label} name={name}>
      {(props) => (
        <Input
          {...props}
          {...input}
          onChange={(event) => onText(event.target.value)}
          ref={field}
          type="text"
        />
      )}
    </Field>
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
  onChange,
}: {
  name: keyof ItemInput;
  label: string;
  hint?: string;
  error?: string;
  columns: string;
  options: { value: string; label: string; icon?: LucideIcon }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `item-${name}`;

  return (
    <div>
      <p className="mb-1.5 text-sm leading-none font-medium" id={`${id}-label`}>
        {label}
      </p>
      <input name={name} type="hidden" value={value} />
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
