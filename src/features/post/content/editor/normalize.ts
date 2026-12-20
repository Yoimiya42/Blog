/**
 * TipTap serialises every attribute it declares, including presentation
 * attributes and unset optionals. Schema v1 stores content only, so editor
 * output is reduced to the attributes the shared schema defines before it is
 * validated and saved.
 *
 * Unknown node and mark names are passed through untouched: hiding them here
 * would turn a misconfigured extension into silent data loss instead of a
 * validation error.
 */

/** Attributes schema v1 keeps, by node name. Any other attribute is dropped. */
export const PERSISTED_NODE_ATTRIBUTES: Record<string, readonly string[]> = {
  heading: ["level", "id"],
  orderedList: ["start"],
  image: ["mediaId", "alt", "caption"],
  codeBlock: ["language"],
  taskItem: ["checked"],
};

/** Attributes schema v1 keeps, by mark name. */
export const PERSISTED_MARK_ATTRIBUTES: Record<string, readonly string[]> = {
  link: ["href"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickAttributes(
  allowed: readonly string[] | undefined,
  attrs: unknown,
): Record<string, unknown> | undefined {
  if (!allowed || !isRecord(attrs)) return undefined;

  const kept: Record<string, unknown> = {};
  for (const key of allowed) {
    const value = attrs[key];
    // An unset optional arrives as null; the schema expects it to be absent.
    if (value !== null && value !== undefined) kept[key] = value;
  }

  return Object.keys(kept).length > 0 ? kept : undefined;
}

function normalizeMark(mark: unknown): unknown {
  if (!isRecord(mark) || typeof mark.type !== "string") return mark;

  const attrs = pickAttributes(
    PERSISTED_MARK_ATTRIBUTES[mark.type],
    mark.attrs,
  );
  return attrs ? { type: mark.type, attrs } : { type: mark.type };
}

function normalizeNode(node: unknown): unknown {
  if (!isRecord(node) || typeof node.type !== "string") return node;

  const result: Record<string, unknown> = { type: node.type };

  const attrs = pickAttributes(
    PERSISTED_NODE_ATTRIBUTES[node.type],
    node.attrs,
  );
  if (attrs) result.attrs = attrs;

  if (typeof node.text === "string") result.text = node.text;
  if (Array.isArray(node.marks)) result.marks = node.marks.map(normalizeMark);
  if (Array.isArray(node.content)) {
    result.content = node.content.map(normalizeNode);
  }

  return result;
}

/**
 * Returns unknown on purpose: the caller must still run
 * validateArticleDocument. Normalisation is a convenience for the editor, not
 * a trust boundary.
 */
export function normalizeEditorDocument(input: unknown): unknown {
  return dropTrailingParagraph(normalizeNode(input));
}

function isEmptyParagraph(node: unknown): boolean {
  return (
    isRecord(node) &&
    node.type === "paragraph" &&
    (!Array.isArray(node.content) || node.content.length === 0)
  );
}

/**
 * StarterKit's trailing node appends an empty paragraph after a final code
 * block or image so the cursor can leave it. That paragraph is editor-only
 * (article-content-schema.md); persisting it would make every such document
 * differ from its stored form the moment it opens. A blank draft keeps its
 * single paragraph.
 */
function dropTrailingParagraph(doc: unknown): unknown {
  if (!isRecord(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) {
    return doc;
  }
  const { content } = doc;
  if (content.length < 2 || !isEmptyParagraph(content.at(-1))) return doc;

  return { ...doc, content: content.slice(0, -1) };
}
