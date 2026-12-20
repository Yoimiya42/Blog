import { CONTENT_SCHEMA_VERSION } from "./types";
import { validateArticleDocument, type ValidationResult } from "./validate";

/**
 * Brings a stored body to the current schema and validates it. Stored rows
 * keep their version until the next save, so readers call this instead of
 * comparing versions.
 *
 * Version 1 to 2 is the identity: version 2 only adds `taskList` and
 * `taskItem`, and reinterprets no version 1 node or attribute.
 */
export function upgradeArticleDocument(
  content: unknown,
  version: number,
): ValidationResult {
  if (!Number.isInteger(version) || version < 1) return unsupported(version);
  if (version > CONTENT_SCHEMA_VERSION) return unsupported(version);

  return validateArticleDocument(content);
}

function unsupported(version: number): ValidationResult {
  return {
    ok: false,
    issues: [
      { path: "content", message: `unsupported schema version ${version}` },
    ],
  };
}
