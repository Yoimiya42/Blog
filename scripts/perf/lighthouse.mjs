#!/usr/bin/env node
// Runs Lighthouse on each budget route against a running build and reports
// performance and accessibility scores (Issue #67, ADR-0041). Scores below the
// PRD minimums are warnings, not failures: a CI runner and a local Worker are
// too noisy to gate on.
//
// Usage: node scripts/perf/lighthouse.mjs <base-url>
import { appendFileSync, readFileSync } from "node:fs";

import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";

const base = process.argv[2];
if (!base) {
  console.error("usage: lighthouse.mjs <base-url>");
  process.exit(2);
}

const budgets = JSON.parse(
  readFileSync(new URL("./budgets.json", import.meta.url), "utf8"),
);
const minimum = budgets.lighthouse;

const chrome = await chromeLauncher.launch({
  chromeFlags: ["--headless=new", "--no-sandbox"],
});
const rows = [];

try {
  for (const route of budgets.routes) {
    for (const formFactor of ["mobile", "desktop"]) {
      const result = await lighthouse(
        new URL(route.path, base).href,
        {
          port: chrome.port,
          onlyCategories: ["performance", "accessibility"],
          logLevel: "error",
        },
        formFactor === "desktop" ? desktopConfig : undefined,
      );
      const { categories } = result.lhr;
      const performance = Math.round(categories.performance.score * 100);
      const accessibility = Math.round(categories.accessibility.score * 100);
      const low =
        performance < minimum.performance[formFactor] ||
        accessibility < minimum.accessibility;
      rows.push(
        `| ${route.name} | ${formFactor} | ${performance} | ${accessibility} | ${low ? "below minimum" : "ok"} |`,
      );
      if (low) {
        console.log(
          `::warning::${route.path} (${formFactor}) scored performance ${performance}, accessibility ${accessibility}`,
        );
      }
    }
  }
} finally {
  await chrome.kill();
}

const table = [
  "### Lighthouse",
  "",
  `Minimums: performance ${minimum.performance.desktop} desktop, ${minimum.performance.mobile} mobile; accessibility ${minimum.accessibility}. Local Worker on a CI runner: compare trends, not single runs.`,
  "",
  "| Route | Form factor | Performance | Accessibility | Result |",
  "|---|---|---|---|---|",
  ...rows,
  "",
].join("\n");

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
