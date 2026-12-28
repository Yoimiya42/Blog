import { expect, type Locator } from "@playwright/test";

/**
 * Waits until React handles the element. Only for tests about the moment
 * before that; every other test types at once, as an owner would.
 */
export async function waitForReact(field: Locator): Promise<void> {
  await expect
    .poll(() =>
      field.evaluate((element) =>
        Object.keys(element).some((key) => key.startsWith("__reactProps")),
      ),
    )
    .toBe(true);
}
