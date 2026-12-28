"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Hands over text typed before React took over a server-rendered field. The
 * browser shows it, but no change event reached the component, so without this
 * its state stays empty until the next keystroke. Attach the ref to the field.
 *
 * Not for a textarea that starts with text: React puts the rendered text back
 * when it takes over. Keep that one read-only with `useIsInteractive`.
 */
export function useEarlyInput<T extends HTMLInputElement | HTMLTextAreaElement>(
  onText: (text: string) => void,
) {
  const field = useRef<T>(null);

  useEffect(() => {
    const element = field.current;
    // `defaultValue` is what the server rendered.
    if (element && element.value !== element.defaultValue) {
      onText(element.value);
    }
    // Once, when the field becomes interactive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return field;
}

const noSubscribe = () => () => {};

/** False in the server's HTML and until React has taken over the page. */
export function useIsInteractive(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}
