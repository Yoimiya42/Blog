import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/**
 * Runs the project's own ESLint configuration, so the test also fails when a
 * rule exists but no longer applies to a file (Issue #254).
 */
const eslint = new ESLint();
const RULE = "architecture/import-boundaries";

async function messages(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  expect(result.messages.filter(({ fatal }) => fatal)).toEqual([]);
  return result.messages
    .filter(({ ruleId }) => ruleId === RULE)
    .map(({ message }) => message);
}

const DATABASE = "Only repository files may import database access.";
const FEATURE = "Import feature modules through their public index.";

// Loading the configuration takes seconds on a cold start.
describe("import boundaries", { timeout: 60_000 }, () => {
  it.each([
    ["static", 'import { getDatabase } from "@/lib/db/client";'],
    ["relative", 'import { getDatabase } from "../lib/db/client";'],
    ["dynamic", 'export const load = () => import("@/lib/db/client");'],
    [
      "relative dynamic",
      'export const load = () => import("../lib/db/client");',
    ],
    ["template", "export const load = () => import(`@/lib/db/client`);"],
    ["re-export", 'export { getDatabase } from "@/lib/db/client";'],
    ["re-export of all", 'export * from "@/lib/db/client";'],
    ["type", 'export type Db = import("@/lib/db/client").Db;'],
  ])("rejects database access from a page: %s", async (_form, code) => {
    expect(await messages("src/app/probe.ts", code)).toEqual([DATABASE]);
  });

  it.each([
    ["static", 'import { a } from "@/features/tag/server/tag.repository";'],
    ["relative", 'import { a } from "../../tag/server/tag.repository";'],
    ["dynamic", 'export const a = () => import("@/features/tag/schema");'],
    ["relative dynamic", 'export const a = () => import("../../tag/schema");'],
  ])("rejects the internals of another module: %s", async (_form, code) => {
    expect(
      await messages("src/features/post/server/probe.service.ts", code),
    ).toEqual([FEATURE]);
  });

  it("covers services and the Worker entry", async () => {
    expect(
      await messages(
        "src/features/post/server/probe.service.ts",
        'export const load = () => import("@/lib/db/client");',
      ),
    ).toEqual([DATABASE]);
    expect(
      await messages(
        "worker/probe.ts",
        'import { a } from "../src/features/post/schema";',
      ),
    ).toEqual([FEATURE]);
  });

  it.each([
    [
      "src/features/post/server/probe.repository.ts",
      'import { getDatabase } from "@/lib/db/client";',
    ],
    [
      "src/features/post/server/probe.service.ts",
      'export const a = () => import("./post.repository");',
    ],
    [
      "src/features/post/server/probe.service.ts",
      'export const a = () => import("@/features/media");',
    ],
    ["src/app/probe.ts", 'import { a } from "@/features/post";'],
    [
      "worker/probe.ts",
      'import { purgeExpiredRecords } from "../src/lib/db/retention";',
    ],
  ])("allows %s: %s", async (filePath, code) => {
    expect(await messages(filePath, code)).toEqual([]);
  });
});
