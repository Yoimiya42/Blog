import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { BACKUP_CRON, BackupStatusLine, runBackup } from "@/features/backup";
import {
  BACKUP_TABLES,
  EXCLUDED_TABLES,
} from "@/features/backup/server/backup.repository";
import { readBackupStatus } from "@/features/backup/server/backup.service";

import {
  assertNewDatabase,
  parseBackup,
  restoreBackup,
  selectMigrations,
} from "../../scripts/restore-backup.mjs";
import {
  createEmptyDatabase,
  createMigratedDatabase,
  listMigrationFiles,
  type TestDatabase,
} from "../helpers/d1";

const NOW = new Date("2027-01-03T03:47:00.000Z");
const ODD_TEXT = "中文 ' \" \\ \n; -- 😀";
const longDocument = JSON.stringify({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: ODD_TEXT.repeat(6000) }],
    },
  ],
});

function fakeBucket() {
  const objects = new Map<string, string>();
  const bucket = {
    put: vi.fn(async (key: string, body: Uint8Array) => {
      objects.set(key, new TextDecoder().decode(body));
    }),
  };

  return { bucket: bucket as unknown as R2Bucket, objects };
}

const listing = (...dates: string[]) =>
  ({
    list: async () => ({
      objects: dates.map((date) => ({ uploaded: new Date(date) })),
    }),
  }) as unknown as R2Bucket;

let source: TestDatabase;
let target: TestDatabase;

beforeAll(async () => {
  [source, target] = await Promise.all([
    createMigratedDatabase(),
    createMigratedDatabase(),
  ]);
  const { db } = source;
  await db.batch([
    // Wrangler creates this table; the test helper does not.
    db.prepare(
      "CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT)",
    ),
    db.prepare(
      "INSERT INTO d1_migrations (name) VALUES ('0001_a.sql'), ('0002_b.sql')",
    ),
    db.prepare(
      "INSERT INTO user (id, name, email) VALUES ('u1', 'Owner', 'owner@example.test')",
    ),
    db.prepare(
      "INSERT INTO session (id, user_id, token, expires_at) VALUES ('s1', 'u1', 'SECRET', '2030-01-01T00:00:00.000Z')",
    ),
    db.prepare(
      "INSERT INTO verification (id, identifier, value, expires_at) VALUES ('v1', 'a', 'SECRET', '2030-01-01T00:00:00.000Z')",
    ),
    db.prepare(
      "INSERT INTO rate_limit (id, key, count, last_request) VALUES ('r1', 'SECRET', 1, 1)",
    ),
    db
      .prepare(
        "INSERT INTO post (id, slug, title, content) VALUES ('p1', 'a', ?1, ?2), ('p2', 'b', 'Original', '{}')",
      )
      .bind(ODD_TEXT, longDocument),
    // p1 is read first and references p2, which is read later.
    db.prepare(
      "UPDATE post SET translation_of = 'p2', language = 'en' WHERE id = 'p1'",
    ),
  ]);
});

afterAll(async () => {
  await Promise.all([source.dispose(), target.dispose()]);
});

describe("weekly backup (ADR-0049)", () => {
  it("covers every table of the schema", async () => {
    const { results } = await target.db
      .prepare(
        `SELECT name FROM sqlite_schema
         WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'`,
      )
      .all<{ name: string }>();

    expect([...BACKUP_TABLES, ...EXCLUDED_TABLES].sort()).toEqual(
      results.map(({ name }) => name).sort(),
    );
  });

  it("runs on a configured trigger and stays out of Previews", () => {
    const config = readFileSync("wrangler.jsonc", "utf8");
    const [production, previews] = config.split('"previews": {');

    expect(production).toMatch(
      new RegExp(`"crons": \\[.*"${BACKUP_CRON.replaceAll("*", "\\*")}"`),
    );
    expect(production).toContain('"binding": "BACKUP"');
    expect(previews).not.toContain("BACKUP");
  });

  it("stores one dated object without short-lived records", async () => {
    const { bucket, objects } = fakeBucket();
    const result = await runBackup(source.db, bucket, NOW);
    const text = objects.get("d1/2027-01-03.jsonl")!;

    expect(result).toEqual({
      key: "d1/2027-01-03.jsonl",
      rows: 3,
      bytes: Buffer.byteLength(text),
    });
    expect(text).not.toContain("SECRET");
    expect(JSON.parse(text.split("\n")[0])).toMatchObject({
      version: 1,
      createdAt: NOW.toISOString(),
      migration: "0002_b.sql",
      tables: { user: 1, post: 2, reaction: 0 },
    });
  });

  it("fails the run when the object cannot be stored", async () => {
    const bucket = {
      put: async () => {
        throw new Error("R2 is down");
      },
    } as unknown as R2Bucket;

    await expect(runBackup(source.db, bucket, NOW)).rejects.toThrow("R2");
  });

  it("checks for a new database before any migration runs", async () => {
    const empty = await createEmptyDatabase();
    try {
      await expect(assertNewDatabase(empty.db)).resolves.toBeUndefined();
    } finally {
      await empty.dispose();
    }
    await expect(assertNewDatabase(target.db)).rejects.toThrow(
      "The database already holds",
    );
  });

  it("restores into an empty database only", async () => {
    const { bucket, objects } = fakeBucket();
    await runBackup(source.db, bucket, NOW);
    const backup = parseBackup([...objects.values()][0]);

    expect(longDocument.length).toBeGreaterThan(100_000);
    expect(await restoreBackup(target.db, backup)).toMatchObject({
      user: 1,
      post: 2,
      media: 0,
    });
    const read = (db: D1Database) =>
      db.prepare("SELECT * FROM post ORDER BY id").all();
    expect((await read(target.db)).results).toEqual(
      (await read(source.db)).results,
    );

    await expect(restoreBackup(target.db, backup)).rejects.toThrow(
      "The database is not empty: user, post",
    );
  });
});

describe("parseBackup", () => {
  const header = (tables: object, version = 1) =>
    JSON.stringify({ version, createdAt: "x", migration: "m", tables });

  it("refuses an incomplete or unknown file", () => {
    expect(() => parseBackup("")).toThrow("Not a backup");
    expect(() => parseBackup(header({}, 2))).toThrow("Not a backup");
    expect(() => parseBackup(header({ tag: 1 }))).toThrow("Incomplete export");
    expect(() =>
      parseBackup(`${header({})}\n{"table":"tag","row":{}}`),
    ).toThrow("Unexpected table");
  });

  it("refuses a name that is not a plain identifier", () => {
    expect(() =>
      parseBackup(
        `${header({ tag: 1 })}\n${JSON.stringify({ table: "tag", row: { 'id") --': 1 } })}`,
      ),
    ).toThrow("Unexpected name");
  });
});

describe("selectMigrations", () => {
  it("stops at the migration of the export", () => {
    const files = listMigrationFiles();

    expect(selectMigrations([...files].reverse(), files[2])).toEqual(
      files.slice(0, 3),
    );
    expect(() => selectMigrations(files, "9999_missing.sql")).toThrow(
      "Migration not found",
    );
  });
});

describe("backup status", () => {
  it("uses the newest export and warns after 8 days", async () => {
    const bucket = listing("2027-01-03T03:47:05Z", "2026-12-27T03:47:05Z");

    expect(
      await readBackupStatus(bucket, new Date("2027-01-11T03:47:00Z")),
    ).toEqual({ state: "fresh", date: "2027-01-03" });
    expect(
      await readBackupStatus(bucket, new Date("2027-01-11T03:48:00Z")),
    ).toEqual({ state: "stale", date: "2027-01-03" });
    expect(await readBackupStatus(listing(), NOW)).toEqual({
      state: "missing",
    });
  });

  it("reports an unreadable bucket instead of failing the page", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const bucket = {
      list: async () => {
        throw new Error("R2 is down");
      },
    } as unknown as R2Bucket;

    expect(await readBackupStatus(bucket, NOW)).toEqual({ state: "unknown" });
    expect(error).toHaveBeenCalledOnce();
  });

  it("shows the date, and says so when the backup is late", () => {
    const show = (state: "fresh" | "stale") =>
      renderToStaticMarkup(
        createElement(BackupStatusLine, {
          status: { state, date: "2027-01-03" },
        }),
      );

    expect(show("fresh")).toContain("Last backup 2027-01-03");
    expect(show("fresh")).not.toContain("has not run");
    expect(show("stale")).toContain("has not run");
  });
});
