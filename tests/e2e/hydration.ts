import { expect, type Locator } from "@playwright/test";

/**
 * Waits until React handles the element. Text typed into the server-rendered
 * field before that is not in the component's state, so its button stays off.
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
