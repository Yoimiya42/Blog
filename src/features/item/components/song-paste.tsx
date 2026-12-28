"use client";

import { ClipboardPaste, LoaderCircle, Plus } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { isNetworkError } from "@/lib/local-copy";
import { SONGS_PER_LOOKUP } from "@/lib/metadata";

import type { CollectionWork } from "../collection-schema";
import { addSongsAction } from "../server/collection.actions";
import { readSongLinks } from "../song-links";

/** Adds several songs by their Apple Music links (FR-LIFE-12). */
export function SongPaste({
  disabled,
  onSongs,
}: {
  disabled: boolean;
  /** Returns how many songs did not fit. */
  onSongs: (songs: CollectionWork[]) => number;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function add() {
    const { ids, refused } = readSongLinks(text);
    if (ids.length === 0) {
      setProblems([
        refused.length > 0
          ? "None of these links names a song. Share the song itself, not its album or playlist."
          : "No link found.",
      ]);
      return;
    }
    if (ids.length > SONGS_PER_LOOKUP) {
      setProblems([
        `${ids.length} songs are too many at once. Paste up to ${SONGS_PER_LOOKUP}.`,
      ]);
      return;
    }

    startTransition(async () => {
      try {
        const result = await addSongsAction(ids);
        if (!result.ok) {
          setProblems([
            result.reason === "busy"
              ? "Apple Music is busy. Wait a minute and try again."
              : "Apple Music did not answer. Try again.",
          ]);
          return;
        }

        const left = onSongs(result.songs);
        const found = [
          ...refused.map((link) => `Not a song: ${link}`),
          ...result.missing.map((id) => `Unknown to Apple Music: ${id}`),
          ...(left > 0 ? [`The collection is full: ${left} left out.`] : []),
        ];
        toast(
          result.songs.length === 1
            ? "1 song added."
            : `${result.songs.length} songs added.`,
        );
        setText("");
        setProblems(found);
        if (found.length === 0) setOpen(false);
      } catch (error) {
        if (!isNetworkError(error)) throw error;
        setProblems(["Not sent. Check the connection and try again."]);
      }
    });
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setProblems([]);
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button disabled={disabled} type="button" variant="outline">
          <ClipboardPaste aria-hidden />
          Paste links
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto p-5">
        <DialogTitle>Paste song links</DialogTitle>
        <DialogDescription className="mt-1.5">
          Up to {SONGS_PER_LOOKUP} Apple Music links, in the order of the
          playlist. New songs join the life list at once.
        </DialogDescription>
        <Textarea
          aria-label="Song links"
          autoComplete="off"
          className="mt-4 max-h-60 min-h-32 text-sm [overflow-wrap:anywhere] pointer-coarse:text-base"
          onChange={(event) => setText(event.target.value)}
          placeholder="https://music.apple.com/…"
          value={text}
        />
        {problems.length > 0 ? (
          <ul
            className="mt-3 space-y-1 text-sm text-destructive [overflow-wrap:anywhere]"
            role="alert"
          >
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex justify-end">
          <Button
            disabled={pending || text.trim() === ""}
            onClick={add}
            type="button"
          >
            {pending ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Plus aria-hidden />
            )}
            {pending ? "Adding…" : "Add songs"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
