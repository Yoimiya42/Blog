import { expect, test } from "@playwright/test";

test("the homepage loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  expect((await page.goto("/"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});
