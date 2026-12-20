#!/usr/bin/env node
// Measures gzipped first-load JavaScript per route against a running build
// and fails above the budget (Issue #67, ADR-0041).
//
// First-load JavaScript is every external module the HTML references by
// <script src> or <link rel="modulepreload">, plus the closure of their static
// imports. Dynamic import() chunks load later and are excluded.
//
// Usage: node scripts/perf/first-load-js.mjs <base-url>
import { appendFileSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const base = process.argv[2];
if (!base) {
  console.error("usage: first-load-js.mjs <base-url>");
  process.exit(2);
}

const budgets = JSON.parse(
  readFileSync(new URL("./budgets.json", import.meta.url), "utf8"),
);

const ENTRY_PATTERN =
  /<(?:script\b[^>]*\bsrc|link\b[^>]*\brel="modulepreload"[^>]*\bhref)="([^"]+\.js)"/g;
// Static `import x from "./a.js"`, `import "./a.js"`, and `export … from`.
// `import(` is dynamic and deliberately not matched.
const STATIC_IMPORT_PATTERN =
  /(?:^|[^\w$.])(?:import|export)\s*(?:[\w$*{}\s,]*?\bfrom\s*)?["']([^"']+\.js)["']/g;

const cache = new Map();

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

async function moduleSource(url) {
  if (!cache.has(url)) cache.set(url, fetchText(url));
  return cache.get(url);
}

async function firstLoadJs(path) {
  const pageUrl = new URL(path, base);
  const html = await fetchText(pageUrl);
  const pending = [...html.matchAll(ENTRY_PATTERN)].map(
    (match) => new URL(match[1], pageUrl).href,
  );
  const seen = new Set();
  let gzipBytes = 0;

  while (pending.length > 0) {
    const url = pending.pop();
    // Same-origin only: a third-party script would break ADR-0003 anyway.
    if (seen.has(url) || new URL(url).origin !== pageUrl.origin) continue;
    seen.add(url);
    const source = await moduleSource(url);
    gzipBytes += gzipSync(source, { level: 9 }).length;
    for (const match of source.matchAll(STATIC_IMPORT_PATTERN)) {
      pending.push(new URL(match[1], url).href);
    }
  }

  return { modules: seen.size, kb: gzipBytes / 1024 };
}

const limit = budgets.firstLoadJsKb;
const rows = [];
let failed = false;

for (const route of budgets.routes) {
  const { modules, kb } = await firstLoadJs(route.path);
  const over = kb > limit;
  failed ||= over;
  rows.push(
    `| ${route.name} | \`${route.path}\` | ${modules} | ${kb.toFixed(1)} | ${limit} | ${over ? "over" : "ok"} |`,
  );
  if (over) {
    console.log(
      `::error::${route.path} loads ${kb.toFixed(1)} KB gzipped JS, budget ${limit} KB`,
    );
  }
}

const table = [
  "### First-load JavaScript (gzipped)",
  "",
  "| Route | Path | Modules | KB | Budget KB | Result |",
  "|---|---|---|---|---|---|",
  ...rows,
  "",
].join("\n");

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
process.exit(failed ? 1 : 0);
