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
