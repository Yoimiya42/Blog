#!/usr/bin/env node
// Restores a weekly backup (ADR-0049) into an empty remote D1 database.
//
//   node scripts/restore-backup.mjs --file <export.jsonl> --name <database> --id <database id>
//
// Applies the migrations up to the one named in the export, inserts the rows
// in one transaction, and reads them back. It first refuses a database that
// holds any table, so a wrong id cannot touch production.
// Procedure: docs/runbooks/production-recovery.md.

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";

const FORMAT_VERSION = 1;
const IDENTIFIER = /^[a-z][a-z0-9_]*$/;

/** Reads an export and checks that it is complete. */
export function parseBackup(text) {
  const [first, ...lines] = text.split("\n").filter((line) => line !== "");
  const header = JSON.parse(first ?? "null");
  if (header?.version !== FORMAT_VERSION) {
    throw new Error("Not a backup this script can read.");
  }

  const tables = new Map(Object.keys(header.tables).map((name) => [name, []]));
  for (const line of lines) {
    const { table, row } = JSON.parse(line);
    if (!tables.has(table)) throw new Error(`Unexpected table: ${table}`);
    tables.get(table).push(row);
  }

  for (const [name, rows] of tables) {
    const names = [name, ...rows.flatMap((row) => Object.keys(row))];
    if (!names.every((value) => IDENTIFIER.test(value))) {
      throw new Error(`Unexpected name in table ${name}`);
    }
    if (rows.length !== header.tables[name]) {
      throw new Error(
        `Incomplete export: ${name} holds ${rows.length} rows, expected ${header.tables[name]}.`,
      );
    }
  }

  return { createdAt: header.createdAt, migration: header.migration, tables };
}

/** The migrations a target needs before the rows of `backup` fit. */
export function selectMigrations(files, migration) {
  const sorted = files.filter((file) => file.endsWith(".sql")).sort();
  const last = sorted.indexOf(migration);
  if (last === -1) throw new Error(`Migration not found: ${migration}`);

  return sorted.slice(0, last + 1);
}

/** Runs before the migrations: even those must not reach a database in use. */
export async function assertNewDatabase(db) {
  const { results } = await db
    .prepare(
      `SELECT name FROM sqlite_schema
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'`,
    )
    .all();
  if (results.length > 0) {
    throw new Error(
      `The database already holds ${results.length} tables. Create a new one.`,
    );
  }
}

async function readTables(db, names) {
  const results = await db.batch(
    names.map((name) => db.prepare(`SELECT * FROM "${name}"`)),
  );

  return new Map(names.map((name, index) => [name, results[index].results]));
}

const sortRows = (rows) => rows.map((row) => JSON.stringify(row)).sort();

/** Inserts every row, then compares the database with the export. */
export async function restoreBackup(db, backup) {
  const names = [...backup.tables.keys()];
  const existing = await readTables(db, names);
  const used = names.filter((name) => existing.get(name).length > 0);
  if (used.length > 0) {
    throw new Error(`The database is not empty: ${used.join(", ")}`);
  }

  const inserts = names.flatMap((name) =>
    backup.tables.get(name).map((row) => {
      const columns = Object.keys(row);
      return db
        .prepare(
          `INSERT INTO "${name}" (${columns.map((column) => `"${column}"`).join(", ")})
           VALUES (${columns.map(() => "?").join(", ")})`,
        )
        .bind(...columns.map((column) => row[column]));
    }),
  );
  // A row may reference a later one, such as a translation and its original.
  await db.batch([db.prepare("PRAGMA defer_foreign_keys = on"), ...inserts]);

  const restored = await readTables(db, names);
  const counts = {};
  for (const name of names) {
    const rows = restored.get(name);
    if (!isDeepStrictEqual(sortRows(rows), sortRows(backup.tables.get(name)))) {
      throw new Error(`Restored rows differ from the export: ${name}`);
    }
    counts[name] = rows.length;
  }

  return counts;
}

function applyMigrations(config) {
  const require = createRequire(import.meta.url);
  const manifestPath = require.resolve("wrangler/package.json");
  const { bin } = require(manifestPath);
  const entry = join(
    dirname(manifestPath),
    typeof bin === "string" ? bin : bin.wrangler,
  );
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [entry, "d1", "migrations", "apply", "DB", "--remote", "--config", config],
    { encoding: "utf8", env: { ...process.env, CI: "true" } },
  );
  if (status !== 0) {
    throw new Error(
      `The migrations could not be applied.\n${stdout}\n${stderr}`,
    );
  }
}

async function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      file: { type: "string" },
      name: { type: "string" },
      id: { type: "string" },
    },
  });
  if (!values.file || !values.name || !values.id) {
    throw new Error("Provide --file, --name, and --id.");
  }

  const backup = parseBackup(readFileSync(values.file, "utf8"));
  console.log(`Export of ${backup.createdAt}, migration ${backup.migration}`);

  const directory = mkdtempSync(join(tmpdir(), "restore-backup-"));
  try {
    const source = join(import.meta.dirname, "..", "migrations");
    const migrations = join(directory, "migrations");
    mkdirSync(migrations);
    for (const file of selectMigrations(
      readdirSync(source),
      backup.migration,
    )) {
      copyFileSync(join(source, file), join(migrations, file));
    }
    const config = join(directory, "wrangler.json");
    writeFileSync(
      config,
      JSON.stringify({
        name: "restore-backup",
        compatibility_date: "2026-09-03",
        d1_databases: [
          {
            binding: "DB",
            database_name: values.name,
            database_id: values.id,
            migrations_dir: "migrations",
            remote: true,
          },
        ],
      }),
    );

    const { getPlatformProxy } = await import("wrangler");
    const proxy = await getPlatformProxy({
      configPath: config,
      persist: false,
    });
    try {
      await assertNewDatabase(proxy.env.DB);
      applyMigrations(config);
      console.table(await restoreBackup(proxy.env.DB, backup));
      console.log("Every restored row matches the export.");
    } finally {
      await proxy.dispose();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
