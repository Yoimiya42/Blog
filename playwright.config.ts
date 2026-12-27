import { defineConfig, devices } from "@playwright/test";

import { OWNER_SESSION, PORT } from "./scripts/e2e/settings.mjs";

const baseURL = `http://127.0.0.1:${PORT}`;
// The installed Chrome: no browser download, on a laptop or in CI.
const browser = { ...devices["Desktop Chrome"], channel: "chrome" };

/**
 * Critical-path smoke tests against the built Worker (architecture.md,
 * Testing). At most 10. One worker: the tests share one database.
 */
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "sign-in", testMatch: "sign-in.spec.ts", use: browser },
    { name: "public", testMatch: "public.spec.ts", use: browser },
    {
      name: "owner",
      testMatch: ["owner.spec.ts", "early-typing.spec.ts"],
      dependencies: ["sign-in"],
      use: { ...browser, storageState: OWNER_SESSION },
    },
  ],
  webServer: {
    command: "node scripts/e2e/server.mjs",
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
