import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { CONFIG, STATE } from "../../scripts/e2e/settings.mjs";

interface VerificationRow {
  value: string;
}

/** The stored value is `<SHA-256 of the code, base64url>:<attempts>`. */
function readStoredHash(email: string): string {
  const require = createRequire(import.meta.url);
  const manifest = require.resolve("wrangler/package.json");
  const { bin } = require(manifest) as { bin: { wrangler: string } };
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [
      join(dirname(manifest), bin.wrangler),
      ...["d1", "execute", "DB", "--local", "--json"],
      ...["--config", CONFIG, "--persist-to", STATE],
      "--command",
      `SELECT value FROM verification WHERE identifier LIKE '%${email}' ORDER BY created_at DESC LIMIT 1`,
    ],
    { encoding: "utf8" },
  );
  const [result] = JSON.parse(stdout) as { results: VerificationRow[] }[];
  const value = result?.results[0]?.value;
  if (!value) throw new Error(`No sign-in code is stored. ${stderr}`);

  return value.split(":")[0]!;
}

/**
 * The code just created for `email`. The database holds only its hash, so the
 * million possible codes are tried; this takes about a second.
 */
export function findSignInCode(email: string): string {
  const stored = readStoredHash(email);
  for (let number = 0; number < 1_000_000; number += 1) {
    const code = String(number).padStart(6, "0");
    if (createHash("sha256").update(code).digest("base64url") === stored) {
      return code;
    }
  }
  throw new Error("The stored hash matches no six-digit code.");
}
