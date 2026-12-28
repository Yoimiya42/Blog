/**
 * Tables written to the weekly backup (ADR-0049). A new table must be added
 * here or to `EXCLUDED_TABLES`; a test compares both with the migrations.
 */
export const BACKUP_TABLES = [
  "user",
  "account",
  "category",
  "tag",
  "media",
  "post",
  "post_tag",
  "post_view",
  "editor_background",
  "post_editor_background",
  "moment",
  "moment_media",
  "reaction",
  "item",
  "item_experience",
  "item_facet",
  "collection",
  "collection_item",
] as const;

/** Short-lived records. A backup must not outlive their periods (PRD 6.5). */
export const EXCLUDED_TABLES = [
  "session",
  "verification",
  "rate_limit",
] as const;

export type BackupRow = Record<string, string | number | null>;

export interface BackupSnapshot {
  /** The last applied migration, or null when none is recorded. */
  migration: string | null;
  tables: { name: string; rows: BackupRow[] }[];
}

export function createBackupRepository(db: D1Database) {
  return {
    /** One batch is one transaction, so the tables agree with each other. */
    async readSnapshot(): Promise<BackupSnapshot> {
      const [migrations, ...tables] = await db.batch<BackupRow>([
        db.prepare("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1"),
        ...BACKUP_TABLES.map((name) => db.prepare(`SELECT * FROM "${name}"`)),
      ]);

      return {
        migration: (migrations.results[0]?.name as string | undefined) ?? null,
        tables: BACKUP_TABLES.map((name, index) => ({
          name,
          rows: tables[index].results,
        })),
      };
    },
  };
}
