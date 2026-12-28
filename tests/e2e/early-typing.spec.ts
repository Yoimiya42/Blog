import { expect, test, type Page } from "@playwright/test";

import { waitForReact } from "./hydration";

/** Holds back every script, as on a slow phone. Returns the release. */
async function holdScripts(page: Page): Promise<() => void> {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*.js", async (route) => {
    await held;
    await route.continue();
  });

  return release;
}

async function typeBeforeScripts(
  page: Page,
  path: string,
  field: { role: "textbox" | "searchbox"; name: string },
  text: string,
  whileHeld: () => Promise<void> = async () => {},
) {
  const release = await holdScripts(page);
  await page.goto(path, { waitUntil: "commit" });
  const input = page.getByRole(field.role, { name: field.name, exact: true });
  await input.fill(text);
  await whileHeld();
  release();
  await waitForReact(input);
  await expect(input).toHaveValue(text);
}

test("text typed before the page is ready counts", async ({ page }) => {
  await typeBeforeScripts(
    page,
    "/admin/moments",
    { role: "textbox", name: "Moment" },
    "Typed at once",
  );
  await expect(
    page.getByRole("button", { name: "Post", exact: true }),
  ).toBeEnabled();

  await typeBeforeScripts(
    page,
    "/admin/settings",
    { role: "textbox", name: "New category name" },
    "Travel",
  );
  await expect(
    page.getByRole("button", { name: "Add category" }),
  ).toBeEnabled();

  await typeBeforeScripts(
    page,
    "/admin/posts",
    { role: "searchbox", name: "Filter posts" },
    "nothing has this title",
  );
  await expect(page.getByText("No matches.").first()).toBeVisible();

  // The server ignores an address it does not know, so any will do.
  const request = page.waitForRequest(/send-verification-otp/);
  await page.context().clearCookies();
  await typeBeforeScripts(
    page,
    "/login",
    { role: "textbox", name: "Email" },
    "early@example.test",
    async () => {
      // Sent by the browser, the form would put the address into the URL.
      await expect(
        page.getByRole("button", { name: "Continue" }),
      ).toBeDisabled();
      await page.getByRole("textbox", { name: "Email" }).press("Enter");
    },
  );
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "Continue" }).click();
  expect((await request).postDataJSON()).toMatchObject({
    email: "early@example.test",
  });
});

test("a title accepts text only once it will be kept", async ({ page }) => {
  await page.goto("/admin/posts/new");
  await expect(page.getByRole("textbox", { name: "Content" })).toBeVisible();
  const post = page.url();

  const release = await holdScripts(page);
  await page.goto(post, { waitUntil: "commit" });
  const title = page.getByRole("textbox", { name: "Title" });
  await expect(title).toBeVisible();
  await expect(title).not.toBeEditable();

  release();
  await expect(title).toBeEditable();
  await title.fill("Kept title");
  await expect(title).toHaveValue("Kept title");
});
