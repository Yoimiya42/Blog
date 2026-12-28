import { expect, test } from "@playwright/test";

import { waitForReact } from "./hydration";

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
  await expect(page.getByRole("heading", { name: "票根" })).toBeVisible();

  // From any part of the site to the others, in the language of the page.
  await page.getByRole("link", { name: "动态" }).click();
  await expect(page.getByRole("heading", { name: "Moments" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.getByRole("link", { name: "Moments" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Life" }).click();
  await expect(
    page.getByRole("heading", { name: "最近在看这些" }),
  ).toBeVisible();

  // The two languages have separate documents, so this is a full page load.
  await page.getByRole("link", { name: "隐私说明" }).click();
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  expect(await lang()).toBe("en");

  // A category without entries is empty, not missing.
  expect((await page.goto("/life/games"))?.status()).toBe(200);
  await expect(page.getByText("还没有内容。")).toBeVisible();
  expect((await page.goto("/life/unknown"))?.status()).toBe(404);
  expect(await lang()).toBe("en");
});

test("a film opens as a card with its own address", async ({ page }) => {
  const card = page.getByRole("dialog");
  const film = page.getByRole("link", { name: "影片 1", exact: true });
  const address = /\/life\/movies\/e2efilm00001$/;
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));

  await page.goto("/life/movies?page=2");
  await waitForReact(film);
  await film.scrollIntoViewIfNeeded();
  const position = await scrolled();
  await film.click();

  // Over the page: its own address and title, and the same list behind it.
  await expect(page).toHaveURL(address);
  await expect(card).toHaveCount(1);
  await expect(page).toHaveTitle("影片 1");
  await expect(page.getByText("2 / 2")).toBeAttached();

  await page.goBack();
  await expect(page).toHaveURL(/\/life\/movies\?page=2$/);
  await expect(card).toHaveCount(0);
  await expect(page).toHaveTitle("影视");
  await expect(film).toBeFocused();
  expect(await scrolled()).toBe(position);

  // Forward sends the list again, without its query.
  await page.goForward();
  await expect(page).toHaveURL(address);
  await expect(card).toHaveCount(1);
  await expect(page.getByText("2 / 2")).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/life\/movies\?page=2$/);
  await expect(film).toBeFocused();

  // Opened directly: the card is in the HTML, over the first page.
  const html = await (
    await page.request.get("/life/movies/e2efilmfirst")
  ).text();
  expect(html).toContain("<dialog");
  await page.goto("/life/movies/e2efilmfirst");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("每一次擦肩都算数。");
  await expect(card.getByText("In the Mood for Love")).toHaveAttribute(
    "lang",
    "en",
  );
  await expect(page).toHaveTitle("花样年华");

  // A second card never joins the first. The list is inert, so script clicks.
  const second = page.getByRole("link", {
    name: "重庆森林",
    includeHidden: true,
  });
  await waitForReact(second);
  await second.evaluate((link: HTMLElement) => link.click());
  await expect(page).toHaveTitle("重庆森林");
  await expect(card).toHaveCount(1);

  await card.getByLabel("关闭").click();
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/\/life\/movies$/);
  await expect(second).toBeFocused();

  // A filtered list has its own address and stays behind a card.
  const status = page.getByLabel("状态");
  await status.selectOption({ label: "看过" });
  await expect(page).toHaveURL(/\/life\/movies\?status=done$/);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await second.click();
  await expect(card).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(/\?status=done$/);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await expect(status).toHaveValue("done");
  await page.getByRole("link", { name: "清除筛选" }).click();
  await expect(page).toHaveURL(/\/life\/movies$/);
  await expect(status).toHaveValue("");

  // The home shows entries of every category, and a card opens over it.
  await page.getByRole("link", { name: "生活" }).click();
  await expect(page).toHaveURL(/\/life$/);
  const reading = page.getByRole("link", { name: "雪国" });
  await reading.click();
  await expect(page).toHaveURL(/\/life\/books\/e2ebookfirst$/);
  await expect(card).toHaveCount(1);
  await expect(page.getByText("在读《雪国》")).toBeAttached();
  await page.goBack();
  await expect(page).toHaveURL(/\/life$/);
  await expect(reading).toBeFocused();
  await page.goto("/life/movies");

  // Books are one click away, on the same kind of page.
  await page.getByRole("link", { name: "书籍" }).click();
  await expect(page).toHaveURL(/\/life\/books$/);
  await expect(page).toHaveTitle("书籍");
  await page.getByRole("link", { name: "雪国" }).click();
  await expect(page).toHaveURL(/\/life\/books\/e2ebookfirst$/);
  await expect(card).toContainText("在读");
  await page.goBack();
  await expect(card).toHaveCount(0);
  await expect(page).toHaveTitle("书籍");
  expect((await page.goto("/life/movies/e2ebookfirst"))?.status()).toBe(404);

  // A collection shows all its works, and each opens as a card over it.
  await page.goto("/life/movies");
  await page.getByRole("link", { name: "两部王家卫" }).click();
  await expect(page).toHaveTitle("两部王家卫");
  // The card lists its viewings, so the works are named by their list.
  const works = page.locator(".poster__work");
  await expect(works).toHaveCount(2);
  await expect(page.locator(".poster__credits")).toContainText(
    "雨水和凤梨罐头。",
  );
  const work = works.last().getByRole("link");
  await work.click();
  await expect(page).toHaveURL(/\/life\/movies\/e2efilmfirst$/);
  await expect(card).toHaveCount(1);
  await expect(works).toHaveCount(2);
  await page.goBack();
  await expect(page).toHaveURL(/\/life\/lists\/e2ecollect01$/);
  await expect(card).toHaveCount(0);
  await expect(work).toBeFocused();
  expect((await page.goto("/life/lists/e2ecollectxx"))?.status()).toBe(404);

  const missing = await page.goto("/life/movies/e2efilmxxxxx");
  expect(missing?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
  await expect(page.getByRole("heading")).toHaveText("没有找到这个页面");
});
