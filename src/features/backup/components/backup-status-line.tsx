import { DatabaseBackup, TriangleAlert } from "lucide-react";

import type { BackupStatus } from "../server/backup.service";

function describe(status: BackupStatus): string {
  switch (status.state) {
    case "fresh":
      return `Last backup ${status.date}`;
    case "stale":
      return `Last backup ${status.date}. The weekly backup has not run since.`;
    case "missing":
      return "No database backup yet. It runs every Sunday.";
    case "unknown":
      return "The backup status could not be read.";
  }
}

/** A failed or missing weekly backup shows here (ADR-0049). */
export function BackupStatusLine({ status }: { status: BackupStatus }) {
  const fresh = status.state === "fresh";
  const Icon = fresh ? DatabaseBackup : TriangleAlert;

  return (
    <p
      className={`mt-4 flex items-center gap-2 text-sm ${
        fresh ? "text-muted-foreground" : "text-destructive"
      }`}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {describe(status)}
    </p>
  );
}
