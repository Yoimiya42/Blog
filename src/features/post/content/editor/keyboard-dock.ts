"use client";

import type { Editor } from "@tiptap/react";
import { useSyncExternalStore } from "react";

/**
 * Keeps the editor toolbar above the on-screen keyboard (FR-ADMIN-09). iOS
 * Safari never resizes the page for the keyboard, so an element fixed to the
 * bottom hides behind it. Only the visual viewport reports the visible part.
 */

const TOUCH_QUERY = "(pointer: coarse)";

function subscribeTouch(onChange: () => void) {
  const query = window.matchMedia(TOUCH_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True where writing normally brings up an on-screen keyboard. */
export function useTouchInput(): boolean {
  return useSyncExternalStore(
    subscribeTouch,
    () => window.matchMedia(TOUCH_QUERY).matches,
    () => false,
  );
}

type Viewport = Pick<VisualViewport, "height" | "offsetTop" | "scale">;

/** Taller than any browser bar, shorter than any keyboard. */
const MIN_KEYBOARD_HEIGHT = 120;

/**
 * Where the keyboard starts, measured from the top of the layout viewport.
 * Null while it is closed: iOS 26 can keep a stale `offsetTop` after closing,
 * so the closed state must not depend on it.
 */
export function keyboardTop(
  layoutHeight: number,
  viewport: Viewport,
): number | null {
  // Pinch zoom also shrinks the visual viewport; `scale` cancels it out.
  const covered = layoutHeight - viewport.height * viewport.scale;
  if (covered < MIN_KEYBOARD_HEIGHT) return null;

  return viewport.offsetTop + viewport.height;
}

const CARET_GAP = 12;

/** How far to scroll so that the caret sits between `top` and `bottom`. */
export function caretScroll(
  caret: { top: number; bottom: number },
  top: number,
  bottom: number,
): number {
  if (caret.bottom > bottom - CARET_GAP) {
    return caret.bottom - bottom + CARET_GAP;
  }
  if (caret.top < top + CARET_GAP) return caret.top - top - CARET_GAP;

  return 0;
}

const DOCK_SELECTOR = "[data-keyboard-dock]";

/**
 * ProseMirror measures the visible area from the top of the layout viewport
 * and does not know about the toolbar, so on touch devices the caret is
 * scrolled here. Returns false when there is no docked toolbar.
 */
export function scrollCaretIntoView(view: Editor["view"]): boolean {
  const dock = document.querySelector(DOCK_SELECTOR);
  const viewport = window.visualViewport;
  if (!dock || !viewport) return false;

  const distance = caretScroll(
    view.coordsAtPos(view.state.selection.head),
    Math.max(viewport.offsetTop, 0),
    dock.getBoundingClientRect().top,
  );
  if (distance !== 0) window.scrollBy(0, distance);

  return true;
}

/**
 * Holds `dock` directly above the keyboard, or at the bottom of the screen
 * without one. Returns the function that stops it.
 */
export function attachKeyboardDock(
  dock: HTMLElement,
  editor: Pick<Editor, "isFocused" | "view">,
): () => void {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  const page = document.documentElement;
  let frame = 0;
  let open = false;
  let height = viewport.height;

  function place(visible: VisualViewport) {
    const layoutHeight = Math.max(window.innerHeight, page.clientHeight);
    const top = keyboardTop(layoutHeight, visible);
    dock.style.setProperty("--visible-height", `${visible.height}px`);
    // From the top, not the bottom: the bottom edge of the layout viewport
    // moves with Safari's own bars.
    dock.style.top = top === null ? "" : "0";
    dock.style.bottom = top === null ? "" : "auto";
    dock.style.transform =
      top === null ? "" : `translateY(calc(${top}px - 100%))`;

    // Scroll room for the last lines, which the keyboard would cover: the page
    // itself ends below it.
    page.style.setProperty(
      "--keyboard-height",
      top === null ? "0px" : `${layoutHeight - visible.height}px`,
    );

    // The keyboard just opened or grew over the line being typed.
    const covered = top !== null && (!open || visible.height < height);
    open = top !== null;
    height = visible.height;
    if (covered && editor.isFocused) scrollCaretIntoView(editor.view);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => viewport && place(viewport));
  }

  place(viewport);
  viewport.addEventListener("resize", schedule);
  viewport.addEventListener("scroll", schedule);
  return () => {
    cancelAnimationFrame(frame);
    viewport.removeEventListener("resize", schedule);
    viewport.removeEventListener("scroll", schedule);
    page.style.removeProperty("--keyboard-height");
  };
}
