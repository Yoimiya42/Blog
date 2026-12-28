"use client";
/* eslint-disable @next/next/no-img-element -- Cloudflare Images serves fixed widths (ADR-0021). */

import { Download, ImageIcon, Trash2, Undo2, Upload } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { ACCEPTED_IMAGE_TYPES } from "@/lib/upload-image";
import { useIsInteractive } from "@/lib/use-early-input";

/** What the next save does with the cover. Nothing is sent before that. */
export type CoverChoice =
  { kind: "keep" } | { kind: "fetch" } | { kind: "remove" } | UploadChoice;

export interface UploadChoice {
  kind: "upload";
  file: File;
}

const BUTTON = { variant: "outline", size: "sm" } as const;

/** The cover of an entry (FR-LIFE-08, FR-ADMIN-35). */
export function CoverField({
  current,
  choice,
  sourceName,
  isNewWork,
  onChange,
}: {
  /** The stored cover, or null for none. */
  current: string | null;
  choice: CoverChoice;
  /** The source of the linked work, or null for an entry typed by hand. */
  sourceName: string | null;
  /** True when a work was picked since the entry was opened. */
  isNewWork: boolean;
  onChange: (choice: CoverChoice) => void;
}) {
  const interactive = useIsInteractive();
  const preview = usePreview(choice.kind === "upload" ? choice.file : null);
  const isFetched =
    sourceName !== null &&
    (choice.kind === "fetch" ||
      (choice.kind === "keep" && isNewWork && current === null));
  const image =
    preview ?? (choice.kind === "keep" && !isFetched ? current : null);
  const note = isFetched
    ? `Comes from ${sourceName} when you save.`
    : choice.kind === "upload"
      ? "Uploads when you save."
      : choice.kind === "remove"
        ? "Goes when you save."
        : current === null
          ? "No cover. The title stands in for it."
          : "";

  return (
    <div>
      <p className="mb-1.5 text-sm leading-none font-medium">Cover</p>
      <div className="flex gap-3">
        <div className="flex aspect-[2/3] w-20 shrink-0 items-center justify-center overflow-hidden rounded-control bg-muted ring-1 ring-border">
          {image ? (
            <img
              alt="Cover"
              className="size-full object-cover"
              decoding="async"
              src={image}
            />
          ) : (
            <ImageIcon aria-hidden className="size-5 text-faint" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <label
              className={buttonVariants({
                ...BUTTON,
                className:
                  "cursor-pointer has-[input:disabled]:pointer-events-none has-[input:disabled]:opacity-50 has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50",
              })}
            >
              {/* No name: the form must not send the file to the action. */}
              <input
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                aria-label="Upload cover"
                className="sr-only"
                disabled={!interactive}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  // Cleared so choosing the same file again fires.
                  event.target.value = "";
                  if (file) onChange({ kind: "upload", file });
                }}
                type="file"
              />
              <Upload aria-hidden />
              Upload
            </label>
            {sourceName && !isFetched ? (
              <Button
                onClick={() => onChange({ kind: "fetch" })}
                type="button"
                {...BUTTON}
              >
                <Download aria-hidden />
                From {sourceName}
              </Button>
            ) : null}
            {choice.kind !== "keep" ? (
              <Button
                onClick={() => onChange({ kind: "keep" })}
                type="button"
                {...BUTTON}
              >
                <Undo2 aria-hidden />
                Undo
              </Button>
            ) : current ? (
              <Button
                onClick={() => onChange({ kind: "remove" })}
                type="button"
                {...BUTTON}
              >
                <Trash2 aria-hidden />
                Remove
              </Button>
            ) : null}
          </div>
          <p
            className="mt-2 text-xs text-muted-foreground empty:hidden"
            role="status"
          >
            {note}
          </p>
        </div>
      </div>
    </div>
  );
}

/** An address for a file on this device, released when it is replaced. */
function usePreview(file: File | null): string | null {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(
    null,
  );

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // The address exists only in the browser, after the file is chosen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return preview?.file === file ? preview.url : null;
}
