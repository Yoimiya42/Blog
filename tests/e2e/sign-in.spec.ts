import { expect, test } from "@playwright/test";

import { OWNER_EMAIL, OWNER_SESSION } from "../../scripts/e2e/settings.mjs";
import { waitForReact } from "./hydration";
import { findSignInCode } from "./sign-in-code";

test("the owner signs in with an emailed code", async ({ page }) => {
  // Without a session the admin looks like any missing page (FR-ADMIN-01).
  expect((await page.goto("/admin"))?.status()).toBe(404);

  await page.goto("/login");
  await waitForReact(page.getByLabel("Email"));
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Verification code")).toBeVisible();

  await page.getByLabel("Verification code").fill(findSignInCode(OWNER_EMAIL));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

  await page.context().storageState({ path: OWNER_SESSION });
});
