// @vitest-environment happy-dom
import type { Editor } from "@tiptap/core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ArticleEditor from "@/features/post/content/editor/article-editor";
import {
  attachKeyboardDock,
  caretScroll,
  keyboardTop,
} from "@/features/post/content/editor/keyboard-dock";

afterEach(() => vi.unstubAllGlobals());

describe("keyboard position", () => {
  it("is the bottom of the visible area while the keyboard is open", () => {
    expect(keyboardTop(800, { height: 460, offsetTop: 0, scale: 1 })).toBe(460);
    expect(keyboardTop(800, { height: 460, offsetTop: 200, scale: 1 })).toBe(
      660,
    );
  });

  it("is absent when closed, even with a stale offset", () => {
    expect(
      keyboardTop(800, { height: 800, offsetTop: 24, scale: 1 }),
    ).toBeNull();
    // Browser bars are not a keyboard.
    expect(
      keyboardTop(800, { height: 740, offsetTop: 0, scale: 1 }),
    ).toBeNull();
  });

  it("does not mistake pinch zoom for a keyboard", () => {
    expect(
      keyboardTop(800, { height: 400, offsetTop: 100, scale: 2 }),
    ).toBeNull();
  });
});

describe("caret scrolling", () => {
  it("moves only a caret outside the visible part", () => {
    expect(caretScroll({ top: 200, bottom: 220 }, 0, 400)).toBe(0);
    expect(caretScroll({ top: 390, bottom: 410 }, 0, 400)).toBe(22);
    expect(caretScroll({ top: 5, bottom: 25 }, 0, 400)).toBe(-7);
  });
});

describe("docked element", () => {
  it("follows the keyboard and returns to the bottom", () => {
    const viewport = Object.assign(new EventTarget(), {
      height: 800,
      offsetTop: 0,
      scale: 1,
    });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
      run();
      return 1;
    });
    const dock = document.createElement("div");
    const stop = attachKeyboardDock(dock, {
      isFocused: false,
    } as unknown as Editor);
    expect(dock.style.transform).toBe("");

    Object.assign(viewport, { height: 460, offsetTop: 100 });
    viewport.dispatchEvent(new Event("resize"));
    expect(dock.style.transform).toBe("translateY(calc(560px - 100%))");
    expect(parseFloat(dock.style.top)).toBe(0);
    const room = () =>
      document.documentElement.style.getPropertyValue("--keyboard-height");
    expect(room()).toBe("340px");

    Object.assign(viewport, { height: 800, offsetTop: 24 });
    viewport.dispatchEvent(new Event("resize"));
    expect(dock.style.transform).toBe("");
    expect(dock.style.top).toBe("");
    expect(room()).toBe("0px");

    stop();
    expect(room()).toBe("");
    Object.assign(viewport, { height: 460 });
    viewport.dispatchEvent(new Event("resize"));
    expect(dock.style.transform).toBe("");
  });
});

describe("editor toolbar on a touch device", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(pointer: coarse)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        createElement(ArticleEditor, {
          initialDocument: {
            type: "doc",
            content: [
              { type: "paragraph", content: [{ type: "text", text: "Body." }] },
            ],
          },
          name: "content",
          labelledBy: "label",
        }),
      ),
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("docks one toolbar outside the editor's panels", () => {
    expect(document.querySelectorAll('[role="toolbar"]')).toHaveLength(1);
    expect(container.querySelector('[role="toolbar"]')).toBeNull();
    expect(
      document.querySelector('body > [data-keyboard-dock] [role="toolbar"]'),
    ).not.toBeNull();
  });

  it("adds a code block with one tap", async () => {
    const button = document.querySelector<HTMLButtonElement>(
      '[data-keyboard-dock] [aria-label="Code block"]',
    )!;
    await act(async () => button.click());

    const { editor } = container.querySelector(
      ".ProseMirror",
    ) as HTMLElement & {
      editor: Editor;
    };
    expect(editor.getJSON().content?.[0]).toMatchObject({
      type: "codeBlock",
      attrs: { language: "plaintext" },
    });
  });
});
