#!/usr/bin/env node
// Serves the built Worker for the smoke tests with a fresh local database and
// a throwaway owner. Nothing here reaches Cloudflare, Resend, or `.env`.
//
// Usage: npm run build:vinext, then `npm run test:e2e` starts this script.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { CONFIG, OWNER_EMAIL, PORT, STATE } from "./settings.mjs";

if (!existsSync(CONFIG)) {
  console.error("No built Worker. Run `npm run build:vinext` first.");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const manifest = require.resolve("wrangler/package.json");
const { bin } = require(manifest);
const wrangler = join(
  dirname(manifest),
  typeof bin === "string" ? bin : bin.wrangler,
);
const env = { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" };
const local = ["--config", CONFIG, "--persist-to", STATE];

function run(...args) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [wrangler, ...args, ...local],
    { env, encoding: "utf8" },
  );
  if (status === 0) return;
  console.error(stdout, stderr);
  process.exit(1);
}

rmSync(STATE, { recursive: true, force: true });
mkdirSync(STATE, { recursive: true });
const seed = join(STATE, "seed.sql");
writeFileSync(
  seed,
  `INSERT INTO user (id, name, email, email_verified, role)
VALUES ('e2e-owner', 'Owner', '${OWNER_EMAIL}', 1, 'OWNER');
INSERT INTO category (id, name, created_at)
VALUES ('e2e-category', 'Engineering', 1766000000000);
INSERT INTO item (id, type, title, original_title, original_language, creator, year, status, score, recommendation, created_at)
VALUES
  ('e2efilmfirst', 'FILM', '花样年华', 'In the Mood for Love', 'en', '王家卫', 2000, 'DONE', 9, '每一次擦肩都算数。', 1766000000000),
  ('e2efilmsecon', 'FILM', '重庆森林', NULL, NULL, NULL, NULL, 'DONE', NULL, '', 1766000000000),
  ('e2ebookfirst', 'BOOK', '雪国', NULL, NULL, '川端康成', 1948, 'DOING', NULL, '', 1766000000000);
INSERT INTO item_experience (id, item_id, finished_on)
VALUES ('e2e-1', 'e2efilmfirst', '2024-10'), ('e2e-2', 'e2efilmsecon', '2024-09');
INSERT INTO collection (id, category, title, ranked)
VALUES ('e2ecollect01', 'movies', '两部王家卫', 1);
INSERT INTO collection_item (collection_id, item_id, position, note)
VALUES
  ('e2ecollect01', 'e2efilmsecon', 0, '雨水和凤梨罐头。'),
  ('e2ecollect01', 'e2efilmfirst', 1, '');
-- Enough for a second page. The oldest, number 1, is the last entry on it.
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 60)
INSERT INTO item (id, type, title, status, created_at)
SELECT printf('e2efilm%05d', i), 'FILM', '影片 ' || i, 'WISHLIST', 1765000000000 + i FROM n;
`,
);
run("d1", "migrations", "apply", "DB", "--local");
run("d1", "execute", "DB", "--local", "--file", seed);

const variables = {
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  // Mail goes to this address only. It is not the test owner's, so a sign-in
  // code is created and stored, and no mail request leaves the Worker.
  OWNER_EMAIL: "nobody@example.test",
  AUTH_EMAIL_FROM: "nobody@example.test",
  RESEND_API_KEY: "unused",
};
const server = spawn(
  process.execPath,
  [
    wrangler,
    "dev",
    ...local,
    "--port",
    String(PORT),
    "--ip",
    "127.0.0.1",
    "--show-interactive-dev-session=false",
    ...Object.entries(variables).flatMap(([name, value]) => [
      "--var",
      `${name}:${value}`,
    ]),
  ],
  { env, stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill());
}
server.on("exit", (code) => process.exit(code ?? 0));
