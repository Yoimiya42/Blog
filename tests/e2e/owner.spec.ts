import { expect, test } from "@playwright/test";

import { buildJpeg } from "../helpers/images";

test("the owner publishes a post and a visitor reads it", async ({
  page,
  browser,
}, testInfo) => {
  // A retry meets the database of the failed attempt, and a slug is unique.
  const title = `Smoke test post ${testInfo.retry}`;
  const slug = `smoke-test-post-${testInfo.retry}`;

  await page.goto("/admin");
  await page.getByRole("link", { name: "New post" }).click();
  const body = page.getByRole("textbox", { name: "Content" });
  await expect(body).toBeVisible();

  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await body.click();
  await page.keyboard.type("Written by the smoke test.");

  await page.getByRole("button", { name: "Publish post" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Engineering").click();
  await dialog.getByText("English").click();
  await dialog.getByRole("textbox", { name: "Slug" }).fill(slug);
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  // Publishing ends in the preview.
  await page.waitForURL(/\/preview/);

  const visitor = await browser.newContext({ storageState: undefined });
  const reader = await visitor.newPage();
  await reader.goto("/blog");
  await reader.getByRole("link", { name: title }).click();
  await expect(reader).toHaveURL(new RegExp(`/blog/${slug}$`));
  await expect(reader.getByText("Written by the smoke test.")).toBeVisible();
  // Personal pages stay out of search (FR-SITE-03).
  await expect(reader.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await visitor.close();
});

test("the owner posts a moment", async ({ page }, testInfo) => {
  const text = `Smoke test moment ${testInfo.retry}`;

  await page.goto("/admin/moments");
  await page.getByRole("textbox", { name: "Moment" }).fill(text);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Moment posted.").first()).toBeVisible();

  await page.goto("/moments");
  await expect(page.getByText(text).first()).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
  });

  test("the admin and the editor fit the screen", async ({ page }) => {
    await page.goto("/admin");
    const tabs = page.getByRole("navigation", { name: "Admin" });
    await tabs.getByRole("link", { name: "Posts" }).tap();
    await expect(page.getByRole("heading", { name: "Posts" })).toBeVisible();

    await page.getByRole("link", { name: "New post" }).tap();
    await expect(page.getByRole("textbox", { name: "Content" })).toBeVisible();
    // The toolbar sits at the bottom (FR-ADMIN-09).
    const toolbar = page.getByRole("toolbar", { name: "Formatting" });
    await expect(toolbar).toBeInViewport();
    const box = await toolbar.boundingBox();
    expect(box!.y + box!.height).toBeGreaterThan(660);

    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(375);
  });

  test("the owner adds, finds, and changes a film", async ({
    page,
  }, testInfo) => {
    const title = `霸王别姬 ${testInfo.retry}`;
    await page.goto("/admin");
    await page
      .getByRole("navigation", { name: "Admin" })
      .getByRole("link", { name: "Life list" })
      .tap();
    await page.getByRole("link", { name: "New entry" }).tap();

    // A source that refuses leaves the entry to be typed (FR-LIFE-08). The
    // test never reaches the real one.
    await page.route("https://neodb.social/**", (route) =>
      route.fulfill({
        status: 429,
        headers: { "Access-Control-Allow-Origin": "*" },
      }),
    );
    await page.getByRole("searchbox", { name: "Search by title" }).fill(title);
    await page.getByRole("button", { name: "Find" }).tap();
    await expect(page.getByText("NeoDB is busy.")).toBeVisible();
    await page.getByRole("button", { name: "Type it by hand" }).tap();
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue(title);
    await page.getByRole("radio", { name: "9", exact: true }).tap();
    await page.getByLabel("Upload cover").setInputFiles({
      name: "cover.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(buildJpeg({ width: 200, height: 300 })),
    });
    await page.getByRole("textbox", { name: "Finished" }).fill("2025-02-30");
    const save = page.getByRole("button", { name: "Save" });
    await expect(save).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);

    // A refused save keeps what was typed.
    await save.tap();
    await expect(page.getByText("No such date.")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Title", exact: true }),
    ).toHaveValue(title);
    await page.getByRole("textbox", { name: "Finished" }).fill("20250203");
    await save.tap();
    await page.waitForURL(/\/admin\/life$/);

    await page.getByRole("searchbox", { name: "Find by title" }).fill("王别");
    await page.getByRole("button", { name: "Find" }).tap();
    await page.getByRole("link", { name: title }).tap();
    await expect(page.getByRole("textbox", { name: "Finished" })).toHaveValue(
      "2025-02-03",
    );
    await expect(
      page.getByRole("radio", { name: "9", exact: true }),
    ).toBeChecked();

    await expect(page.getByRole("img", { name: "Cover" })).toHaveAttribute(
      "src",
      /^\/media\//,
    );

    // Covers stay apart from the owner's images (FR-ADMIN-35).
    const inLibrary = page.getByRole("button", { name: `Open ${title}` });
    await page.goto("/admin/media");
    await expect(page.getByRole("link", { name: "Uploads" })).toBeVisible();
    await expect(inLibrary).toHaveCount(0);
    await page.getByRole("link", { name: "Covers" }).tap();
    await expect(inLibrary).toBeVisible();

    // Public at once, and last finished first.
    await page.goto("/life/movies");
    await expect(
      page.getByRole("main").getByRole("listitem").first(),
    ).toContainText(title);

    // Seen again: one tap, and the card counts it (FR-LIFE-14).
    await page.goto("/admin/life");
    await page
      .getByRole("listitem")
      .filter({ hasText: title })
      .getByRole("button", { name: "Seen again today" })
      .tap();
    await expect(page.getByText("Added for today.").first()).toBeVisible();
    await page.goto("/life/movies");
    await page.getByRole("link", { name: title }).tap();
    const card = page.getByRole("dialog");
    await expect(card.getByText("看过 2 次")).toBeVisible();
    await expect(card.getByText("2025年2月3日")).toBeVisible();

    // A collection takes works from the list and keeps their order.
    await page.goto("/admin/life/lists");
    await page.getByRole("link", { name: "New collection" }).tap();
    const list = `十佳影片 ${testInfo.retry}`;
    await page.getByRole("textbox", { name: "Title" }).fill(list);
    await page.getByRole("button", { name: "Add works" }).tap();
    const search = page.getByPlaceholder("Title or creator");
    for (const work of ["花样年华", title]) {
      await search.fill(work);
      await page.getByRole("option", { name: work }).tap();
    }
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: `Move ${title} up` }).tap();
    await page.getByLabel(`Note on ${title}`).fill("第一名");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(375);
    await page.getByRole("button", { name: "Save" }).tap();
    await page.waitForURL(/\/admin\/life\/lists$/);
    await page.getByRole("link", { name: list }).tap();
    await expect(page.locator("[data-work]").first()).toContainText(title);
    await expect(page.getByLabel(`Note on ${title}`)).toHaveValue("第一名");
  });
});
