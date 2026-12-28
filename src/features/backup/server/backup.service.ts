import {
  createBackupRepository,
  type BackupSnapshot,
} from "./backup.repository";

/**
 * The weekly trigger, as written in `wrangler.jsonc`. Cloudflare counts
 * weekdays from 1 = Sunday.
 */
export const BACKUP_CRON = "47 3 * * 1";

const FORMAT_VERSION = 1;
const PREFIX = "d1/";
const DAY_MS = 24 * 60 * 60 * 1000;
/** A weekly run plus one day of slack. */
const STALE_AFTER_MS = 8 * DAY_MS;

/**
 * JSON lines: a header, then one row per line. SQL would not restore: D1
 * refuses a statement above 100 KB, and a long post exceeds that (ADR-0049).
 */
export function serializeBackup(snapshot: BackupSnapshot, now: Date): string {
  const header = {
    version: FORMAT_VERSION,
    createdAt: now.toISOString(),
    migration: snapshot.migration,
    tables: Object.fromEntries(
      snapshot.tables.map(({ name, rows }) => [name, rows.length]),
    ),
  };
  const lines = snapshot.tables.flatMap(({ name, rows }) =>
    rows.map((row) => JSON.stringify({ table: name, row })),
  );

  return [JSON.stringify(header), ...lines, ""].join("\n");
}

export interface BackupResult {
  key: string;
  rows: number;
  bytes: number;
}

/** Any failure throws, so the scheduled run is reported as failed. */
export async function runBackup(
  db: D1Database,
  bucket: R2Bucket,
  now: Date = new Date(),
): Promise<BackupResult> {
  const snapshot = await createBackupRepository(db).readSnapshot();
  const body = new TextEncoder().encode(serializeBackup(snapshot, now));
  const key = `${PREFIX}${now.toISOString().slice(0, 10)}.jsonl`;
  await bucket.put(key, body, {
    httpMetadata: { contentType: "application/x-ndjson" },
  });

  return {
    key,
    rows: snapshot.tables.reduce((sum, { rows }) => sum + rows.length, 0),
    bytes: body.byteLength,
  };
}

export type BackupStatus =
  { state: "fresh" | "stale"; date: string } | { state: "missing" | "unknown" };

export async function readBackupStatus(
  bucket: R2Bucket,
  now: Date = new Date(),
): Promise<BackupStatus> {
  try {
    // Exports expire after 90 days, so one page always holds them all.
    const { objects } = await bucket.list({ prefix: PREFIX });
    const newest = objects.reduce<Date | null>(
      (latest, { uploaded }) =>
        latest === null || uploaded > latest ? uploaded : latest,
      null,
    );
    if (newest === null) return { state: "missing" };

    const age = now.getTime() - newest.getTime();
    return {
      state: age > STALE_AFTER_MS ? "stale" : "fresh",
      date: newest.toISOString().slice(0, 10),
    };
  } catch (error) {
    // The admin home must open even when the bucket cannot be read.
    console.error(
      JSON.stringify({ event: "backup.status_failed", error: String(error) }),
    );
    return { state: "unknown" };
  }
}

/** Null where no backup bucket is bound: Previews have none (ADR-0049). */
export async function getBackupStatus(): Promise<BackupStatus | null> {
  // Loaded lazily: the module exists only in the Workers runtime.
  const { env } = await import("cloudflare:workers");
  const bucket: R2Bucket | undefined = env.BACKUP;

  return bucket ? readBackupStatus(bucket) : null;
}
