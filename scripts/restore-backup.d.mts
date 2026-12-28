export interface ParsedBackup {
  createdAt: string;
  migration: string | null;
  tables: Map<string, Record<string, string | number | null>[]>;
}

export function parseBackup(text: string): ParsedBackup;
export function selectMigrations(
  files: readonly string[],
  migration: string | null,
): string[];
export function assertNewDatabase(db: D1Database): Promise<void>;
export function restoreBackup(
  db: D1Database,
  backup: ParsedBackup,
): Promise<Record<string, number>>;
