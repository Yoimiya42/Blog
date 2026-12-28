import { expect, test } from "@playwright/test";

test("the homepage loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  expect((await page.goto("/"))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("the life list is a Chinese page and the rest stays English", async ({
  page,
}) => {
  const lang = () => page.locator("html").getAttribute("lang");

  expect((await page.goto("/life/movies"))?.status()).toBe(200);
  expect(await lang()).toBe("zh-Hans");
  await expect(page.getByRole("heading", { name: "影视" })).toBeVisible();

  // The two languages have separate documents, so this is a full page load.
  await page.getByRole("link", { name: "隐私说明" }).click();
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  expect(await lang()).toBe("en");

  expect((await page.goto("/life/unknown"))?.status()).toBe(404);
  expect(await lang()).toBe("en");
});
