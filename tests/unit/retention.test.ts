import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  purgeExpiredRecords,
  RATE_LIMIT_RETENTION_MS,
} from "@/lib/db/retention";

import { createMigratedDatabase, type TestDatabase } from "../helpers/d1";

const NOW = new Date("2026-12-21T03:17:00.000Z");
const T = NOW.getTime();
// Better Auth writes ISO-8601 text into these columns (migration 0005).
const iso = (time: number) => new Date(time).toISOString();

let database: TestDatabase;

beforeAll(async () => {
  database = await createMigratedDatabase();
  const { db } = database;
  await db.batch([
    db.prepare(
      "INSERT INTO user (id, name, email) VALUES ('u1', 'Owner', 'owner@example.test')",
    ),
    db
      .prepare(
        "INSERT INTO rate_limit (id, key, count, last_request) VALUES ('r1', 'old', 1, ?1), ('r2', 'recent', 1, ?2)",
      )
      .bind(T - RATE_LIMIT_RETENTION_MS - 1, T - RATE_LIMIT_RETENTION_MS + 1),
    db
      .prepare(
        "INSERT INTO verification (id, identifier, value, expires_at) VALUES ('v1', 'a', 'x', ?1), ('v2', 'b', 'y', ?2)",
      )
      .bind(iso(T - 1), iso(T + 60_000)),
    db
      .prepare(
        "INSERT INTO session (id, user_id, token, expires_at) VALUES ('s1', 'u1', 't1', ?1), ('s2', 'u1', 't2', ?2)",
      )
      .bind(iso(T - 1), iso(T + 60_000)),
  ]);
});

afterAll(async () => {
  await database.dispose();
});

describe("purgeExpiredRecords", () => {
  it("deletes stale rate limits and expired codes and sessions only", async () => {
    const { db } = database;

    expect(await purgeExpiredRecords(db, NOW)).toEqual({
      rateLimits: 1,
      verifications: 1,
      sessions: 1,
    });

    const ids = async (table: string) =>
      (
        await db.prepare(`SELECT id FROM ${table} ORDER BY id`).all<{
          id: string;
        }>()
      ).results.map((row) => row.id);

    expect(await ids("rate_limit")).toEqual(["r2"]);
    expect(await ids("verification")).toEqual(["v2"]);
    expect(await ids("session")).toEqual(["s2"]);
  });
});
