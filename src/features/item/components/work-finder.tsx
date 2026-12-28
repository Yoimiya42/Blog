"use client";

import {
  BookOpen,
  ChevronDown,
  Clapperboard,
  ExternalLink,
  Gamepad2,
  LoaderCircle,
  Music,
  PencilLine,
  RefreshCw,
  Search,
  Sparkles,
  Unlink,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { contentTypes } from "@/config/content-types";
import { isNetworkError } from "@/lib/local-copy";
import {
  searchWorks,
  WORK_SOURCES,
  type Work,
  type WorkFailure,
  type WorkKind,
  type WorkSearch,
  type WorkSource,
} from "@/lib/metadata";
import { useEarlyInput, useIsInteractive } from "@/lib/use-early-input";

import { ITEM_TITLE_MAX_LENGTH, type ItemWork } from "../schema";
import { pickWorkAction } from "../server/item.actions";
import type { PickResult } from "../server/item.service";

const RESULTS_SHOWN = 6;

function failureText(
  source: WorkSource,
  failure: WorkFailure | "not_found",
): string {
  const { name } = WORK_SOURCES[source];
  if (failure === "busy") {
    return `${name} is busy. Wait a minute and try again, or type the entry below.`;
  }
  return failure === "not_found"
    ? `${name} no longer has this work. Pick another, or type the entry below.`
    : `${name} did not answer. Try again, or type the entry below.`;
}

function factsLine(work: Work): string {
  const kind = ["BOOK", "GAME", "SONG"].includes(work.type)
    ? null
    : contentTypes[work.type].adminLabel;

  return [kind, work.year, work.creator, work.edition, work.originalTitle]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Finds a work and fills the form from it (FR-LIFE-08). The browser searches;
 * the server answers a pick, so nothing shown here is stored (ADR-0046).
 * A search runs on request only: the sources limit how often one may ask.
 */
export function WorkFinder({
  work,
  itemId,
  isNew,
  kind,
  isDirty,
  onKind,
  onPick,
  onRemove,
  onTypeByHand,
}: {
  /** The work the entry is linked to. */
  work: ItemWork | null;
  itemId: string | null;
  isNew: boolean;
  /** Decides which source is searched. */
  kind: WorkKind;
  /** True while the form holds text that leaving the page would lose. */
  isDirty: () => boolean;
  onKind: (kind: WorkKind) => void;
  onPick: (result: Extract<PickResult, { ok: true }>) => void;
  onRemove: () => void;
  onTypeByHand: (title: string) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<WorkSearch | null>(null);
  const [shown, setShown] = useState(RESULTS_SHOWN);
  const [searching, setSearching] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [listedId, setListedId] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const field = useEarlyInput<HTMLInputElement>(setQuery);
  const interactive = useIsInteractive();

  const focusStatus = useRef(false);

  useEffect(() => () => running.current?.abort(), []);

  useEffect(() => {
    // The chosen button is gone after a pick; keep the keyboard in place.
    // The line can take focus only once it holds text.
    if (message === "" || !focusStatus.current) return;
    focusStatus.current = false;
    status.current?.focus();
  }, [message]);

  function clearMessage() {
    setMessage("");
    setListedId(null);
  }

  async function runSearch(event: FormEvent) {
    event.preventDefault();
    const title = query.trim();
    if (title === "") return;

    running.current?.abort();
    const request = new AbortController();
    running.current = request;
    setSearching(true);
    // Old results must not take a tap meant for the new ones.
    setSearch(null);
    clearMessage();
    try {
      const result = await searchWorks(kind, title, request.signal);
      const { name } = WORK_SOURCES[result.source];
      setSearch(result);
      setShown(RESULTS_SHOWN);
      setMessage(
        !result.ok
          ? failureText(result.source, result.reason)
          : result.works.length === 0
            ? `${name} has no match. Try another title, or type the entry below.`
            : "",
      );
    } catch {
      // A newer search took over, or the page is gone.
      return;
    } finally {
      if (running.current === request) setSearching(false);
    }
  }

  async function pick(chosen: Pick<Work, "source" | "id">) {
    setPicking(chosen.id);
    clearMessage();
    try {
      const result = await pickWorkAction(chosen.source, chosen.id, itemId);
      if (!result.ok && result.reason === "listed") {
        // A work has one entry (FR-ADMIN-12).
        if (!isDirty()) {
          router.push(`/admin/life/${result.itemId}`);
          return;
        }
        setListedId(result.itemId);
        setMessage("Already in the list. What you typed stays on this device.");
        return;
      }
      if (!result.ok) {
        setMessage(failureText(result.source, result.failure));
        return;
      }
      onPick(result);
      setSearch(null);
      focusStatus.current = true;
      setMessage(
        isNew
          ? "Filled. Check the fields, then add your own."
          : "Filled the empty fields. Nothing else changed.",
      );
    } catch (error) {
      if (!isNetworkError(error)) throw error;
      setMessage("Not sent. Check the connection and try again.");
    } finally {
      setPicking(null);
    }
  }

  const works = search?.ok ? search.works : [];
  const isStuck = search !== null && works.length === 0;

  return (
    <section
      aria-labelledby="work-finder"
      className="mt-6 rounded-card border border-border bg-card p-4 sm:p-5"
    >
      <h2
        className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        id="work-finder"
      >
        Fill from a search
      </h2>
      <form className="mt-4 space-y-3" onSubmit={runSearch} role="search">
        <ToggleGroup
          aria-label="What to search"
          className="grid-cols-3 sm:grid-cols-5"
          onValueChange={(value) => value && onKind(value as WorkKind)}
          type="single"
          value={kind}
        >
          <ToggleGroupItem value="SCREEN">
            <Clapperboard aria-hidden />
            Film, TV
          </ToggleGroupItem>
          <ToggleGroupItem value="ANIME">
            <Sparkles aria-hidden />
            Anime
          </ToggleGroupItem>
          <ToggleGroupItem value="BOOK">
            <BookOpen aria-hidden />
            Book
          </ToggleGroupItem>
          <ToggleGroupItem value="GAME">
            <Gamepad2 aria-hidden />
            Game
          </ToggleGroupItem>
          <ToggleGroupItem value="SONG">
            <Music aria-hidden />
            Song
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="flex gap-2">
          <Input
            aria-label="Search by title"
            autoComplete="off"
            autoFocus={isNew}
            enterKeyHint="search"
            maxLength={ITEM_TITLE_MAX_LENGTH}
            onChange={(event) => setQuery(event.target.value)}
            ref={field}
            type="search"
            value={query}
          />
          {/* Disabled until React listens: Enter would reload the page. */}
          <Button disabled={!interactive || searching} type="submit">
            {searching ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Search aria-hidden />
            )}
            {/* Not "Search": the admin bar has a button of that name. */}
            Find
          </Button>
        </div>
      </form>

      {works.length > 0 && search ? (
        <>
          <p className="mt-4 text-xs text-muted-foreground">
            Results from {WORK_SOURCES[search.source].name}
          </p>
          <ul className="mt-1.5 divide-y divide-border">
            {works.slice(0, shown).map((result) => (
              <li key={result.id}>
                <Button
                  className="h-auto w-full justify-start px-2 py-2.5 text-left whitespace-normal pointer-coarse:h-auto"
                  disabled={picking !== null}
                  onClick={() => pick(result)}
                  type="button"
                  variant="ghost"
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block">{result.title}</span>
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {factsLine(result)}
                    </span>
                  </span>
                  {picking === result.id ? (
                    <LoaderCircle aria-hidden className="animate-spin" />
                  ) : null}
                </Button>
              </li>
            ))}
          </ul>
          {works.length > shown ? (
            <Button
              className="mt-1 w-full"
              onClick={() => setShown(works.length)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <ChevronDown aria-hidden />
              Show {works.length - shown} more
            </Button>
          ) : null}
        </>
      ) : null}

      <p
        className="mt-3 text-sm text-muted-foreground outline-none empty:hidden"
        ref={status}
        role="status"
        tabIndex={-1}
      >
        {message}
      </p>
      {listedId ? (
        <Button asChild className="mt-2" size="sm" variant="outline">
          <Link href={`/admin/life/${listedId}`}>
            <PencilLine aria-hidden />
            Open the entry
          </Link>
        </Button>
      ) : null}
      {isStuck ? (
        <Button
          className="mt-2"
          onClick={() => onTypeByHand(query.trim())}
          size="sm"
          type="button"
          variant="outline"
        >
          <PencilLine aria-hidden />
          Type it by hand
        </Button>
      ) : null}

      {work ? (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3 text-sm">
          <a
            className="inline-flex items-center gap-1.5 underline underline-offset-4 pointer-coarse:min-h-11"
            href={work.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            Linked to {WORK_SOURCES[work.source].name}
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
          <div className="flex gap-1">
            <Button
              aria-label={`Fill empty fields from ${WORK_SOURCES[work.source].name}`}
              disabled={!interactive || picking !== null}
              onClick={() => pick({ source: work.source, id: work.externalId })}
              size="icon-sm"
              title="Fill empty fields again"
              type="button"
              variant="ghost"
            >
              {picking === work.externalId ? (
                <LoaderCircle aria-hidden className="animate-spin" />
              ) : (
                <RefreshCw aria-hidden />
              )}
            </Button>
            <Button
              aria-label="Remove the link"
              onClick={() => {
                onRemove();
                setMessage("Link removed. The text stays.");
              }}
              size="icon-sm"
              title="Remove the link"
              type="button"
              variant="ghost"
            >
              <Unlink aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
