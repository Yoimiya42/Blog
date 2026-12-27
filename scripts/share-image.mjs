/**
 * Renders the homepage's share image (FR-HOME-12) from the homepage content.
 * Run `npm run share-image` after changing the name, tagline, or location, and
 * commit the new file.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { Launcher } from "chrome-launcher";

import { homeContent, homeShare } from "../src/features/home/content.ts";

const { identity } = homeContent;
if (!identity) throw new Error("The homepage content has no identity");

const { path, width, height } = homeShare.image;
const output = fileURLToPath(new URL(`../public${path}`, import.meta.url));

const escape = (text) =>
  text.replace(/[&<>]/g, (character) => `&#${character.charCodeAt(0)};`);

// Chat apps crop the image to a centred square, so the text stays inside one.
const html = `<!doctype html>
<meta charset="utf-8">
<style>
  * { margin: 0; }
  body {
    display: grid;
    place-items: center;
    width: ${width}px;
    height: ${height}px;
    background: #ffffff;
    color: #16181d;
    font-family: "Segoe UI", system-ui, sans-serif;
    text-align: center;
  }
  main { width: ${height - 80}px; }
  h1 { font-size: 80px; font-weight: 600; line-height: 1.15; letter-spacing: -0.02em; }
  hr { width: 64px; margin: 32px auto; border: 0; border-top: 4px solid #16181d; }
  p { font-size: 36px; line-height: 1.45; }
  p + p { font-size: 30px; color: #5b616e; }
</style>
<main>
  <h1>${escape(identity.name)}</h1>
  <hr>
  <p>${escape(identity.tagline)}</p>
  ${identity.location ? `<p>${escape(identity.location)}</p>` : ""}
</main>`;

const directory = mkdtempSync(join(tmpdir(), "share-image-"));
try {
  const page = join(directory, "page.html");
  writeFileSync(page, html);
  execFileSync(
    Launcher.getInstallations()[0],
    [
      "--headless=new",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--user-data-dir=${join(directory, "profile")}`,
      `--window-size=${width},${height}`,
      `--screenshot=${output}`,
      pathToFileURL(page).href,
    ],
    { stdio: "ignore", timeout: 30_000 },
  );
} finally {
  rmSync(directory, { recursive: true, force: true, maxRetries: 5 });
}
console.log(`Wrote public${path}`);
