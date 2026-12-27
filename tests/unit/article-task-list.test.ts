// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import {
  ArticleContent,
  deriveArticleContent,
  parseArticleDocument,
} from "@/features/post";
import { articleEditorExtensions } from "@/features/post/content/editor/extensions";
import { normalizeEditorDocument } from "@/features/post/content/editor/normalize";
import { validArticleFixtures } from "@/features/post/content/fixtures";

let editor: Editor | undefined;

afterEach(() => {
  editor?.destroy();
  editor = undefined;
});

function saved(instance: Editor) {
  return parseArticleDocument(normalizeEditorDocument(instance.getJSON()));
}

function typeText(instance: Editor, text: string) {
  for (const character of text) {
    const at = instance.state.selection.from;
    const handled = instance.view.someProp("handleTextInput", (handler) =>
      handler(instance.view, at, at, character, () => instance.state.tr),
    );
    if (!handled) instance.commands.insertContent(character);
  }
}

describe("task list (FR-ADMIN-25)", () => {
  it("round-trips through the editor unchanged", () => {
    editor = new Editor({ extensions: articleEditorExtensions });
    editor.commands.setContent(validArticleFixtures.taskList);

    expect(saved(editor)).toEqual(validArticleFixtures.taskList);
  });

  it.each([
    ["[ ] ", false],
    ["[x] ", true],
  ])("starts a task list from %j", (prefix, checked) => {
    editor = new Editor({ extensions: articleEditorExtensions });
    editor.commands.focus("start");
    typeText(editor, prefix);

    expect(saved(editor).content[0]).toEqual({
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked },
          content: [{ type: "paragraph" }],
        },
      ],
    });
  });

  it("marks editor items for the shared prose styles", () => {
    editor = new Editor({ extensions: articleEditorExtensions });
    editor.commands.setContent(validArticleFixtures.taskList);
    const items = [...editor.view.dom.querySelectorAll("ul > li")];

    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.getAttribute("data-type")).toBe("taskItem");
    }
  });

  it("toggles a paragraph into a task list and back", () => {
    editor = new Editor({
      extensions: articleEditorExtensions,
      content: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "a" }] },
        ],
      },
    });
    editor.commands.focus("end");

    expect(editor.commands.toggleTaskList()).toBe(true);
    expect(saved(editor).content[0].type).toBe("taskList");
    expect(editor.commands.toggleTaskList()).toBe(true);
    expect(saved(editor).content[0].type).toBe("paragraph");
  });

  it("refuses a task list inside a quote", () => {
    editor = new Editor({
      extensions: articleEditorExtensions,
      content: {
        type: "doc",
        content: [
          {
            type: "blockquote",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "q" }] },
            ],
          },
        ],
      },
    });
    editor.commands.focus("end");

    expect(editor.can().toggleTaskList()).toBe(false);
  });

  it("renders the state read-only on the public page", async () => {
    const html = renderToStaticMarkup(
      await ArticleContent({
        document: validArticleFixtures.taskList,
        mediaById: {},
      }),
    );

    expect(html).toContain('data-type="taskList"');
    expect(html).toMatch(/data-checked="true"[^>]*>.*?aria-checked="true"/);
    expect(html).toMatch(/data-checked="false"[^>]*>.*?aria-checked="false"/);
    expect(html.match(/role="checkbox"[^>]*disabled/g)).toHaveLength(2);
    // Radix adds a hidden native input for forms; it stays out of the tree.
    expect(html).not.toMatch(/<input(?![^>]*aria-hidden="true")/);
  });

  it("adds item text to the plain text and reading time", () => {
    expect(deriveArticleContent(validArticleFixtures.taskList).plainText).toBe(
      "done\ntodo\nnote",
    );
  });
});
