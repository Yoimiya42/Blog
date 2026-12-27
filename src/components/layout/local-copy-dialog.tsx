"use client";

import { Cloud, Smartphone, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const EXCERPT_LENGTH = 160;

export interface CopyVersion {
  /** Epoch milliseconds. */
  at: number;
  text: string;
}

/** The end of the text: versions of one draft mostly differ there. */
function excerpt(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  if (flat === "") return "Empty";

  return flat.length > EXCERPT_LENGTH
    ? `…${flat.slice(-EXCERPT_LENGTH)}`
    : flat;
}

/**
 * Asks which version to keep when the server is newer than the text on this
 * device (FR-ADMIN-10). It cannot be dismissed: typing on without an answer
 * would overwrite the copy.
 */
export function LocalCopyDialog({
  device,
  server,
  onUseDevice,
  onUseServer,
}: {
  /** Null closes the dialog. */
  device: CopyVersion | null;
  server: CopyVersion;
  onUseDevice: () => void;
  onUseServer: () => void;
}) {
  return (
    <Dialog open={device !== null}>
      {device ? (
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto p-5"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          showClose={false}
        >
          <DialogTitle>Which version do you want to keep?</DialogTitle>
          <DialogDescription className="mt-1.5">
            This device has unsent text, and the server has a newer version. The
            one you do not keep is discarded.
          </DialogDescription>
          <Version icon={Smartphone} label="This device" version={device} />
          <Version icon={Cloud} label="Server" version={server} />
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button onClick={onUseServer} type="button" variant="outline">
              <Cloud aria-hidden />
              Keep the server’s
            </Button>
            <Button onClick={onUseDevice} type="button" variant="outline">
              <Smartphone aria-hidden />
              Use this device’s
            </Button>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function Version({
  icon: Icon,
  label,
  version,
}: {
  icon: LucideIcon;
  label: string;
  version: CopyVersion;
}) {
  return (
    <section className="mt-4 rounded-control border border-border p-3">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden className="size-4 text-faint" />
        {label}
        <time
          className="ml-auto text-xs font-normal text-muted-foreground"
          dateTime={new Date(version.at).toISOString()}
        >
          {new Date(version.at).toLocaleString("en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
      </h3>
      <p className="mt-2 text-sm break-words text-muted-foreground">
        {excerpt(version.text)}
      </p>
    </section>
  );
}
