"use client";

import type { Editor } from "@tiptap/react";
import { useSyncExternalStore } from "react";

/**
 * Keeps the editor toolbar above the on-screen keyboard (FR-ADMIN-09).
 *
 * iOS Safari never resizes the page for the keyboard, and reports a page
 * scroll only after it has painted it. A toolbar that follows the page
 * therefore jumps, and scrolling the page for the caret fights Safari's own
 * scrolling. So on a touch device the page does not scroll at all: the admin
 * canvas becomes a scroll box that ends at the toolbar (`data-keyboard-layout`
 * in globals.css), and only opening or closing the keyboard moves anything.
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

const LAYOUT_ATTRIBUTE = "data-keyboard-layout";
const OPEN_ATTRIBUTE = "data-keyboard-open";
const SCROLL_BOX = `:root[${LAYOUT_ATTRIBUTE}] [data-admin-canvas]`;

/**
 * Scrolls the canvas, never the page, until the caret is visible. Both
 * rectangles share one origin, so the visual viewport does not matter here.
 * Returns false without the keyboard layout: ProseMirror then scrolls.
 */
export function scrollCaretIntoView(view: Editor["view"]): boolean {
  const box = document.querySelector(SCROLL_BOX);
  if (!box) return false;

  const { top, bottom } = box.getBoundingClientRect();
  const distance = caretScroll(
    view.coordsAtPos(view.state.selection.head),
    top,
    bottom,
  );
  if (distance !== 0) box.scrollTop += distance;

  return true;
}

/**
 * Turns the keyboard layout on, with `dock` directly above the keyboard or at
 * the bottom of the screen. Returns the function that turns it off.
 */
export function attachKeyboardDock(
  dock: HTMLElement,
  editor: Pick<Editor, "isFocused" | "view">,
): () => void {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  const page = document.documentElement;
  let frame = 0;
  let room = Infinity;

  function place(visible: VisualViewport) {
    const layoutHeight = Math.max(window.innerHeight, page.clientHeight);
    const open = keyboardTop(layoutHeight, visible) !== null;
    page.toggleAttribute(OPEN_ATTRIBUTE, open);
    if (open) {
      page.style.setProperty("--visible-top", `${visible.offsetTop}px`);
      page.style.setProperty("--visible-height", `${visible.height}px`);
    } else {
      page.style.removeProperty("--visible-top");
      page.style.removeProperty("--visible-height");
    }
    page.style.setProperty("--dock-height", `${dock.offsetHeight}px`);

    // The keyboard or the image panel just covered the line being typed.
    const next = (open ? visible.height : layoutHeight) - dock.offsetHeight;
    const shrank = next < room;
    room = next;
    if (shrank && editor.isFocused) scrollCaretIntoView(editor.view);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => viewport && place(viewport));
  }

  page.setAttribute(LAYOUT_ATTRIBUTE, "");
  place(viewport);
  viewport.addEventListener("resize", schedule);
  viewport.addEventListener("scroll", schedule);
  const panel = new ResizeObserver(schedule);
  panel.observe(dock);
  return () => {
    cancelAnimationFrame(frame);
    viewport.removeEventListener("resize", schedule);
    viewport.removeEventListener("scroll", schedule);
    panel.disconnect();
    page.removeAttribute(LAYOUT_ATTRIBUTE);
    page.removeAttribute(OPEN_ATTRIBUTE);
    for (const name of ["--visible-top", "--visible-height", "--dock-height"]) {
      page.style.removeProperty(name);
    }
  };
}
