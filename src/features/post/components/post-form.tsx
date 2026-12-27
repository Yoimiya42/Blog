"use client";

import dynamic from "next/dynamic";
import { Send } from "lucide-react";
import {
  useActionState,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { LocalCopyDialog } from "@/components/layout/local-copy-dialog";
import { Button } from "@/components/ui/button";
import { showFlash, toast } from "@/components/ui/toast";
import { isActionRedirect, isNetworkError, NOT_SENT } from "@/lib/local-copy";
import { useIsInteractive } from "@/lib/use-early-input";
import { cn } from "@/lib/utils";
// Type only: the category index also exports server modules.
import type { Category } from "@/features/category";

import { deriveArticleStats } from "../content/derive";
import type { ImageUploadConfig } from "../content/image-upload";
import type { ArticleDocument } from "../content/types";
import { POST_TITLE_MAX_LENGTH, type PostStatus } from "../schema";
import {
  autosavePostAction,
  savePostAction,
  type PostFormState,
  type PostFormValues,
} from "../server/post.actions";
import type { CoverValue } from "./cover-field";
import { createDraftAutosave, type AutosaveStatus } from "./draft-autosave";
import type { TranslationTarget } from "./language-field";
import {
  EditorBackdrop,
  EditorBackgroundControl,
  useEditorBackground,
  type EditorBackgroundConfig,
} from "./editor-background";
import { PostEditorHeader } from "./post-editor-header";
import {
  createPostCopyKeeper,
  postCopyText,
  readPostCopy,
  type PostCopy,
} from "./post-local-copy";
import {
  FieldError,
  PublishDialog,
  SETTINGS_FIELDS,
  type PostSettings,
} from "./publish-dialog";
import { UnsavedChangesGuard } from "./unsaved-guard";

const AUTOSAVE_INTERVAL_MS = 10_000;
const STATS_DELAY_MS = 400;

/**
 * Fields compared against the last save. Title and content are tracked by
 * autosave, which saves them for drafts (ADR-0035).
 */
const TRACKED_FIELDS = [
  "slug",
  "summary",
  "tags",
  "coverId",
  "pinned",
  "categoryId",
  "language",
  "translationOf",
] as const;

/**
 * Mirrors `TAGS_PER_POST_MAX` in the tag module, checked by a unit test. The
 * tag index re-exports its repository, so this client module cannot import it.
 */
export const TAG_LIMIT_HINT = 10;

interface PostFormProps {
  /** Null creates a post. */
  postId: string | null;
  initialValues: PostFormValues;
  /**
   * The validated stored document. Null when the stored content is not valid
   * schema v1: the editor stays closed and a save keeps the stored content.
   */
  initialDocument: ArticleDocument | null;
  /** Null for a post that does not exist yet. */
  status: PostStatus | null;
  /** Version token of the stored post. Null for a new post. */
  version: string | null;
  /** True once the post has been published; the slug can no longer change. */
  slugFrozen: boolean;
  /** Image upload endpoint, from the media module through the page. */
  imageUpload?: ImageUploadConfig;
  /** Display URLs of the images in `initialDocument`, by media id. */
  initialMediaUrls?: Readonly<Record<string, string>>;
  /** Media ids in `initialDocument` that were deleted from the library. */
  deletedMediaIds?: readonly string[];
  /** Every tag name in the library, offered by the tag picker. */
  tagSuggestions?: readonly string[];
  /** Page actions for the header row, such as Delete. */
  headerActions?: ReactNode;
  /** Opens with the title selected, for a blank draft (ADR-0030). */
  focusTitle?: boolean;
  /** Edit-view background (FR-ADMIN-26); absent hides the control. */
  background?: EditorBackgroundConfig;
  /** The stored list cover (FR-ADMIN-28). */
  initialCover?: CoverValue | null;
  /** Whether the post is pinned (FR-ADMIN-29). */
  initialPinned?: boolean;
  /** The stored category id, or blank for none (FR-BLOG-18). */
  initialCategoryId?: string;
  /** The stored language code, or blank for none (FR-BLOG-22). */
  initialLanguage?: string;
  /** The stored original's id, or blank for an original (ADR-0038). */
  initialTranslationOf?: string;
  /** The owner's categories, offered by the publish dialog. */
  categories?: readonly Category[];
  /** Posts this one may name as its original. */
  translationTargets?: readonly TranslationTarget[];
}

/** Stands in when the page passes no background, so the hook always runs. */
const NO_BACKGROUND: EditorBackgroundConfig = {
  initial: { opacity: 0, image: null },
  opacities: [],
  save: async () => ({ ok: false, message: "Backgrounds are unavailable." }),
};

// A dynamic import keeps the TipTap runtime out of the statically imported
// module graph, so nothing that imports the post module bundles the editor.
// Until the chunk loads no content field exists, and a save sends none.
const ArticleEditor = dynamic(
  () => import("../content/editor/article-editor"),
  {
    ssr: false,
    // The editor's shape, so nothing jumps when it arrives.
    loading: () => (
      <div
        aria-busy="true"
        aria-label="Loading editor"
        className="min-h-[60vh] space-y-3 pt-14"
        role="status"
      >
        <div className="h-4 w-full motion-safe:animate-pulse rounded-mark bg-foreground/5" />
        <div className="h-4 w-11/12 motion-safe:animate-pulse rounded-mark bg-foreground/5" />
        <div className="h-4 w-4/5 motion-safe:animate-pulse rounded-mark bg-foreground/5" />
      </div>
    ),
  },
);

/** Grows with its content; no scrollbar inside a one-line field. */
function fitHeight(element: HTMLTextAreaElement | null): void {
  if (!element) return;
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

function readStats(content: string) {
  try {
    return deriveArticleStats(JSON.parse(content) as ArticleDocument);
  } catch {
    return null;
  }
}

export function PostForm({
  postId,
  initialValues,
  initialDocument,
  status,
  version,
  slugFrozen,
  imageUpload,
  initialMediaUrls,
  deletedMediaIds,
  tagSuggestions = [],
  headerActions,
  focusTitle = false,
  background: backgroundConfig,
  initialCover = null,
  initialPinned = false,
  initialCategoryId = "",
  initialLanguage = "",
  initialTranslationOf = "",
  categories = [],
  translationTargets = [],
}: PostFormProps) {
  const background = useEditorBackground(backgroundConfig ?? NO_BACKGROUND);
  const formId = useId();

  // The publish dialog's fields (ADR-0035). Held here, not in the dialog, so
  // closing it keeps unsaved choices; hidden inputs carry them on every save.
  const [settings, setSettings] = useState<PostSettings>(() => ({
    slug: initialValues.slug,
    summary: initialValues.summary,
    tags: initialValues.tags,
    cover: initialCover,
    pinned: initialPinned,
    categoryId: initialCategoryId,
    language: initialLanguage,
    translationOf: initialTranslationOf,
  }));
  const [publishOpen, setPublishOpen] = useState(false);
  const changeSettings = useCallback(
    (patch: Partial<PostSettings>) =>
      setSettings((current) => ({ ...current, ...patch })),
    [],
  );
  const initialState: PostFormState = {
    values: initialValues,
    fieldErrors: {},
  };

  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>({
    kind: "idle",
  });
  // Text the server does not have yet stays on this device (ADR-0045).
  const [copy] = useState(() =>
    postId === null ? null : createPostCopyKeeper(postId, initialMediaUrls),
  );
  // Created once: it owns the version token for the life of the form.
  const [autosave] = useState(() =>
    createDraftAutosave({
      initialContent: initialDocument ? JSON.stringify(initialDocument) : "",
      initialTitle: initialValues.title,
      initialVersion: version ?? "",
      save: (current, content, title) =>
        autosavePostAction(postId ?? "", current, content, title),
      onStatus: setAutosaveStatus,
      onUnsaved: (unsaved) =>
        unsaved
          ? copy?.keep(unsaved.version, unsaved.content, unsaved.title)
          : copy?.clear(),
    }),
  );

  // Only an existing draft autosaves. A new post has no row to write to, and
  // a published post would change the public version without a decision.
  const autosaveEnabled =
    postId !== null && status === "DRAFT" && initialDocument !== null;

  useEffect(() => {
    autosave.setEnabled(autosaveEnabled);
  }, [autosave, autosaveEnabled]);

  // Publishing and unpublishing end in a fresh render with a new token.
  useEffect(() => {
    if (version !== null) autosave.syncVersion(version);
  }, [autosave, version]);

  // Those actions redirect back to this same path, which the toaster's path
  // check misses; their flash message is read here instead.
  useEffect(() => {
    if (version !== null) showFlash();
  }, [version]);

  useEffect(() => {
    if (!autosaveEnabled) return;

    const timer = setInterval(
      () => void autosave.flush(),
      AUTOSAVE_INTERVAL_MS,
    );

    // Back online or back in the app: send what waited, without the interval.
    const flush = () => {
      if (document.visibilityState === "visible") void autosave.flush();
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);

    return () => {
      clearInterval(timer);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [autosave, autosaveEnabled]);

  // The indicator is only a dot on a phone, so the first failure is said once.
  const warned = useRef(false);
  useEffect(() => {
    if (autosaveStatus.kind === "saved") warned.current = false;
    if (autosaveStatus.kind !== "error" || warned.current) return;
    warned.current = true;
    toast(NOT_SENT, "error");
  }, [autosaveStatus]);

  const saveOnBlur = useCallback(() => void autosave.flush(), [autosave]);

  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const interactive = useIsInteractive();
  const saving = useRef(false);
  const savedFields = useRef<string | null>(null);

  const readFields = useCallback(() => {
    const form = formRef.current;
    if (!form) return null;
    const data = new FormData(form);
    return JSON.stringify(TRACKED_FIELDS.map((field) => data.get(field)));
  }, []);

  // A fresh server render (mount, publish, unpublish) is the saved baseline.
  useEffect(() => {
    savedFields.current = readFields();
  }, [readFields, version]);

  const isDirty = useCallback(
    () => readFields() !== savedFields.current || autosave.hasUnsavedContent(),
    [autosave, readFields],
  );

  // The header shows the dirty state, so it is mirrored into React state.
  // Checked after the current task: hidden inputs (tags, content) update on
  // render. A timeout, not a frame: frames pause in background tabs.
  const [dirty, setDirty] = useState(false);
  const checkDirty = useCallback(() => {
    setTimeout(() => setDirty(isDirty()), 0);
  }, [isDirty]);

  // Word count follows the document, a little behind the typing.
  const [stats, setStats] = useState(() =>
    initialDocument ? deriveArticleStats(initialDocument) : null,
  );
  const statsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(statsTimer.current), []);

  const onContentChange = useCallback(
    (content: string) => {
      autosave.change(content);
      checkDirty();
      clearTimeout(statsTimer.current);
      statsTimer.current = setTimeout(
        () => setStats(readStats(content)),
        STATS_DELAY_MS,
      );
    },
    [autosave, checkDirty],
  );

  // A save in progress, manual or automatic, for the header indicator.
  const [manualSaving, setManualSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  useEffect(() => {
    if (autosaveStatus.kind === "saved") {
      // The autosave callback is outside React; mirror it once per change.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSavedAt(autosaveStatus.at);
      checkDirty();
    }
  }, [autosaveStatus, checkDirty]);

  // Ctrl or Cmd+S saves a draft from anywhere on the page. A published post
  // changes only through Update, so there it opens the dialog (FR-ADMIN-18).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== "s" ||
        !(event.metaKey || event.ctrlKey) ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      if (status === "PUBLISHED") {
        setPublishOpen(true);
        return;
      }
      // No submitter: a plain save, never publish.
      if (!saving.current) formRef.current?.requestSubmit();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [status]);

  // A blank draft opens with its placeholder title selected, so typing
  // replaces it (ADR-0030).
  useEffect(() => {
    const title = titleRef.current;
    fitHeight(title);
    if (focusTitle && title) {
      title.focus();
      title.select();
    }
  }, [focusTitle]);

  const [state, formAction] = useActionState(
    (previous: PostFormState, formData: FormData) => {
      saving.current = true;
      setManualSaving(true);
      // Queued behind any autosave in flight, and sent with the token that
      // save produced.
      return autosave
        .runExclusive(async (current, latestContent) => {
          if (current !== "") formData.set("version", current);
          // The form data was captured at submit. The editor stays editable
          // while this waits, and a queued autosave may have stored a newer
          // document since; send that one, not the snapshot.
          if (formData.has("content")) formData.set("content", latestContent);

          // A redirecting action may settle without a state; keep the last one.
          const content = formData.get("content");
          const title = formData.get("title");
          let next: PostFormState | undefined;
          try {
            next = (await savePostAction(postId, previous, formData)) as
              PostFormState | undefined;
          } catch (error) {
            if (isActionRedirect(error)) {
              autosave.markSaved(
                autosave.currentVersion(),
                typeof content === "string" ? content : undefined,
                typeof title === "string" ? title : undefined,
              );
            }
            // Rethrown, a lost connection would replace the editor with the
            // error page. React resets the title to the returned value.
            if (!isNetworkError(error)) throw error;
            return {
              ...previous,
              values: {
                ...previous.values,
                ...(typeof title === "string" ? { title } : {}),
              },
              saved: false,
              formError: NOT_SENT,
            };
          }
          // No state means the action redirected, which it does only after
          // a successful write; the fresh render brings the new token.
          const savedVersion =
            next === undefined ? autosave.currentVersion() : next.version;
          if (savedVersion) {
            autosave.markSaved(
              savedVersion,
              typeof content === "string" ? content : undefined,
              typeof title === "string" ? title : undefined,
            );
          }

          return next ?? previous;
        })
        .finally(() => {
          saving.current = false;
          setManualSaving(false);
        });
    },
    initialState,
  );
  const { values, fieldErrors } = state;

  // Leaving the editor saves through the form's own path, so a failure shows
  // its field errors here (FR-ADMIN-18). Resolved by the next new state.
  const leaveSave = useRef<{
    from: PostFormState;
    resolve: (saved: boolean) => void;
  } | null>(null);
  const saveBeforeLeaving = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        const form = formRef.current;
        if (!form) {
          resolve(false);
          return;
        }
        leaveSave.current?.resolve(false);
        leaveSave.current = { from: state, resolve };
        // No submitter: a plain save, never publish.
        form.requestSubmit();
      }),
    [state],
  );

  // Each submission yields a new state object; report its outcome once.
  useEffect(() => {
    const waiting = leaveSave.current;
    if (waiting && waiting.from !== state) {
      leaveSave.current = null;
      waiting.resolve(state.saved === true);
    }

    if (state.saved) {
      savedFields.current = readFields();
      // Mirrors the action's outcome for the header indicator and dialog.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSavedAt(new Date());
      setPublishOpen(false);
      checkDirty();
      toast(status === "PUBLISHED" ? "Updated" : "Saved");
    } else if (state.formError) {
      // A settings error is shown beside its field, in the dialog.
      if (SETTINGS_FIELDS.some((field) => state.fieldErrors[field])) {
        setPublishOpen(true);
      }
      toast(state.formError, "error");
    }
  }, [checkDirty, readFields, state, status]);

  // Publishing ends in a fresh render with the new status; the step is done.
  // Not keyed on the token: a failed publish also renders a new one, and its
  // errors must stay in view.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPublishOpen(false);
  }, [status]);

  // Hidden inputs follow the settings on the next render.
  useEffect(() => {
    checkDirty();
  }, [checkDirty, settings]);

  // Text found on this device when the post opens. A new key remounts the
  // editor: it reads its document once.
  const [opened, setOpened] = useState({
    key: 0,
    document: initialDocument,
    mediaUrls: initialMediaUrls,
  });
  const [choice, setChoice] = useState<PostCopy | null>(null);

  function restore(found: PostCopy) {
    const content = JSON.stringify(found.document);
    copy?.addMediaUrls(found.mediaUrls);
    setOpened((current) => ({
      key: current.key + 1,
      document: found.document,
      mediaUrls: { ...initialMediaUrls, ...found.mediaUrls },
    }));
    if (titleRef.current) {
      titleRef.current.value = found.title;
      fitHeight(titleRef.current);
    }
    autosave.changeTitle(found.title);
    setChoice(null);
    onContentChange(content);
    void autosave.flush();
  }

  useEffect(() => copy?.start(), [copy]);

  useEffect(() => {
    if (postId === null || initialDocument === null) return;
    const found = readPostCopy(postId);
    if (!found) return;

    if (
      found.title.trim() === initialValues.title.trim() &&
      JSON.stringify(found.document) === JSON.stringify(initialDocument)
    ) {
      // The save arrived, only its answer was lost.
      copy?.clear();
    } else if (found.version === version) {
      // Browser storage can only be read after the first render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      restore(found);
      toast("Unsent text restored");
    } else {
      setChoice(found);
    }
    // Once per opening: later server renders carry this form's own saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveView = describeSave({
    autosave: autosaveStatus,
    saving: manualSaving || autosaveStatus.kind === "saving",
    dirty,
    savedAt,
  });

  return (
    <>
      <EditorBackdrop state={background.state} />
      {postId !== null && status !== null ? (
        <PostEditorHeader
          actions={
            <>
              {backgroundConfig ? (
                <EditorBackgroundControl
                  apply={background.apply}
                  imageUpload={imageUpload}
                  opacities={backgroundConfig.opacities}
                  pending={background.pending}
                  reset={background.reset}
                  state={background.state}
                />
              ) : null}
              {headerActions}
              <Button
                aria-label={
                  status === "PUBLISHED" ? "Update post" : "Publish post"
                }
                className="ml-1"
                onClick={() => setPublishOpen(true)}
                size="sm"
                type="button"
              >
                <Send aria-hidden />
                <span className="hidden sm:inline">
                  {status === "PUBLISHED" ? "Update" : "Publish"}
                </span>
              </Button>
            </>
          }
          meta={<SaveIndicator save={saveView} />}
          mode="edit"
          postId={postId}
          status={status}
          // Read at render: saves and autosaves re-render through their status.
          version={autosave.currentVersion() || undefined}
        />
      ) : null}

      {/* The max lengths mirror the server rules; the server remains the authority. */}
      <form
        action={formAction}
        className="mx-auto mt-4 max-w-4xl"
        data-focus-layout
        id={formId}
        noValidate
        onClick={checkDirty}
        onInput={checkDirty}
        onKeyUp={checkDirty}
        ref={formRef}
      >
        <UnsavedChangesGuard
          isDirty={isDirty}
          onDiscard={() => copy?.clear()}
          save={postId !== null ? saveBeforeLeaving : undefined}
          saveOnLeave={status === "DRAFT"}
        />
        {/* The publish dialog's fields, carried with every save. */}
        <input name="slug" type="hidden" value={settings.slug} />
        <input name="summary" type="hidden" value={settings.summary} />
        <input name="tags" type="hidden" value={settings.tags} />
        <input
          name="coverId"
          type="hidden"
          value={settings.cover?.mediaId ?? ""}
        />
        <input
          name="pinned"
          type="hidden"
          value={settings.pinned ? "true" : "false"}
        />
        <input name="categoryId" type="hidden" value={settings.categoryId} />
        <input name="language" type="hidden" value={settings.language} />
        <input
          name="translationOf"
          type="hidden"
          value={settings.translationOf}
        />
        {autosaveStatus.kind === "stopped" ? (
          <p
            className="mb-4 rounded-card bg-card px-4 py-3 text-sm text-destructive ring-1 ring-border"
            data-glass
            role="alert"
          >
            {STOPPED_MESSAGES[autosaveStatus.reason]}
          </p>
        ) : null}
        <div
          className="min-w-0 rounded-card bg-card px-5 py-8 shadow-sm ring-1 ring-border md:px-12 md:py-12"
          data-glass
        >
          <textarea
            aria-describedby={
              fieldErrors.title ? "post-title-error" : undefined
            }
            aria-invalid={fieldErrors.title ? true : undefined}
            aria-label="Title"
            className="block w-full resize-none overflow-hidden bg-transparent text-3xl pointer-coarse:py-1 leading-tight font-semibold tracking-tight outline-none placeholder:text-faint"
            defaultValue={values.title}
            id="post-title"
            maxLength={POST_TITLE_MAX_LENGTH}
            name="title"
            onInput={(event) => {
              const field = event.currentTarget;
              // A title is one line; pasted line breaks become spaces.
              if (/[\r\n]/.test(field.value)) {
                field.value = field.value.replace(/[\r\n]+/g, " ");
              }
              fitHeight(field);
              autosave.changeTitle(field.value);
            }}
            onBlur={saveOnBlur}
            onKeyDown={(event) => {
              // Enter moves to the body, like leaving a heading.
              if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                return;
              }
              event.preventDefault();
              formRef.current
                ?.querySelector<HTMLElement>(".ProseMirror")
                ?.focus();
            }}
            placeholder="Title"
            // React would replace text typed before it takes over.
            readOnly={!interactive}
            ref={titleRef}
            rows={1}
          />
          <FieldError id="post-title-error" message={fieldErrors.title} />

          <hr className="my-6 border-border" />

          <p className="sr-only" id="post-content-label">
            Content
          </p>
          {opened.document ? (
            <ArticleEditor
              imageUpload={imageUpload}
              initialDocument={opened.document}
              deletedMediaIds={deletedMediaIds}
              initialMediaUrls={opened.mediaUrls}
              key={opened.key}
              onMediaUrl={(mediaId, url) =>
                copy?.addMediaUrls({ [mediaId]: url })
              }
              labelledBy="post-content-label"
              name="content"
              onBlur={saveOnBlur}
              onChange={onContentChange}
            />
          ) : (
            <p className="text-sm text-destructive" role="alert">
              The stored content is not valid schema v1 and cannot be opened.
              Saving keeps it unchanged.
            </p>
          )}
          <FieldError id="post-content-error" message={fieldErrors.content} />
        </div>
      </form>

      {initialDocument ? (
        <LocalCopyDialog
          device={
            choice && {
              at: choice.at,
              text: postCopyText(choice.title, choice.document),
            }
          }
          onUseDevice={() => choice && restore(choice)}
          onUseServer={() => {
            copy?.clear();
            setChoice(null);
          }}
          server={{
            at: Number(version),
            text: postCopyText(initialValues.title, initialDocument),
          }}
        />
      ) : null}

      {status !== null ? (
        <PublishDialog
          fieldErrors={fieldErrors}
          formError={state.formError}
          formId={formId}
          imageUpload={imageUpload}
          onChange={changeSettings}
          onOpenChange={setPublishOpen}
          open={publishOpen}
          settings={settings}
          slugFrozen={slugFrozen}
          stats={stats}
          status={status}
          categories={categories}
          tagLimit={TAG_LIMIT_HINT}
          tagSuggestions={tagSuggestions}
          translationTargets={translationTargets}
        />
      ) : null}
    </>
  );
}

const STOPPED_MESSAGES = {
  conflict: "Changed in another tab. Reload.",
  not_found: "Post not found",
} as const;

interface SaveView {
  tone: string;
  label: string;
  detail: string;
}

const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
};

/** One line of save state for the header (FR-ADMIN-23). */
function describeSave({
  autosave,
  saving,
  dirty,
  savedAt,
}: {
  autosave: AutosaveStatus;
  saving: boolean;
  dirty: boolean;
  savedAt: Date | null;
}): SaveView {
  if (autosave.kind === "stopped") {
    return {
      tone: "bg-destructive",
      label: "Autosave stopped",
      detail: STOPPED_MESSAGES[autosave.reason],
    };
  }
  if (saving) {
    return { tone: "bg-warning", label: "Saving…", detail: "Saving" };
  }
  if (autosave.kind === "error") {
    return {
      tone: "bg-destructive",
      label: "On this device",
      detail: "Not sent yet. Kept on this device; retrying.",
    };
  }
  if (dirty) {
    return {
      tone: "bg-warning",
      label: "Unsaved",
      detail: "Drafts autosave. Ctrl+S or ⌘S saves now.",
    };
  }

  return {
    tone: "bg-success",
    label: savedAt
      ? `Saved ${savedAt.toLocaleTimeString([], TIME_FORMAT)}`
      : "Saved",
    detail: "All saved",
  };
}

/** Header save state (FR-ADMIN-23). The label hides on narrow screens. */
function SaveIndicator({ save }: { save: SaveView }) {
  return (
    <span
      className="flex min-w-0 items-center gap-1.5 px-2 text-xs whitespace-nowrap text-muted-foreground"
      role="status"
      title={save.detail}
    >
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", save.tone)}
      />
      <span className="sr-only sm:not-sr-only sm:truncate">{save.label}</span>
    </span>
  );
}
