import { describe, expect, it } from "vitest";

import { upgradeArticleDocument } from "@/features/post";
import { validArticleFixtures } from "@/features/post/content/fixtures";

describe("upgradeArticleDocument", () => {
  it("opens every stored version 1 document unchanged", () => {
    const v1Fixtures = Object.entries(validArticleFixtures)
      .filter(([name]) => name !== "taskList")
      .map(([, fixture]) => fixture);
    for (const fixture of v1Fixtures) {
      const result = upgradeArticleDocument(structuredClone(fixture), 1);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.document).toEqual(fixture);
    }
  });

  it("accepts task lists at version 2", () => {
    expect(upgradeArticleDocument(validArticleFixtures.taskList, 2).ok).toBe(
      true,
    );
  });

  it.each([0, 3, 1.5, Number.NaN])("rejects version %s", (version) => {
    const result = upgradeArticleDocument(
      validArticleFixtures.cjkProse,
      version,
    );
    expect(result.ok).toBe(false);
  });
});
