"use client";

import { useEffect, useRef, useState } from "react";

import {
  createLocalCopyKeeper,
  readLocalCopy,
  type LocalCopy,
} from "./local-copy";

/**
 * Keeps an unsent form on this device and brings it back (ADR-0045,
 * ADR-0051). `T` must survive JSON.
 */
export function useLocalCopy<T>({
  copyKey,
  version,
  draft,
  isDraft,
  isStored,
  onRestore,
}: {
  copyKey: string;
  /** Token of the server version on the page; blank for a new record. */
  version: string;
  /** What the form holds now. */
  draft: T;
  /** Guards against a copy that another release wrote. */
  isDraft: (value: unknown) => value is T;
  /**
   * Whether saving the draft would change nothing. `isNewer` is true when the
   * server was saved after the draft began.
   */
  isStored: (draft: T, isNewer: boolean) => boolean;
  /** Puts a copy into the form. */
  onRestore: (draft: T) => void;
}) {
  const [copy] = useState(() => createLocalCopyKeeper<T>(copyKey));
  const [choice, setChoice] = useState<LocalCopy<T> | null>(null);
  const [restored, setRestored] = useState<T | null>(null);
  const text = JSON.stringify(draft);
  const seen = useRef(text);

  function restore(found: T) {
    onRestore(found);
    setChoice(null);
    setRestored(found);
  }

  useEffect(() => copy.start(), [copy]);

  // Only a change is kept or cleared: the first render must not remove a copy
  // that is still to be restored.
  useEffect(() => {
    if (seen.current === text) return;
    seen.current = text;
    const now = JSON.parse(text) as T;
    if (isStored(now, false)) copy.clear();
    else copy.keep(version, now);
  }, [copy, isStored, text, version]);

  useEffect(() => {
    const found = readLocalCopy(copyKey, isDraft);
    if (!found) return;

    const isNewer = found.version !== version;
    if (isStored(found.data, isNewer)) {
      // The save arrived, only its answer was lost.
      copy.clear();
    } else if (isNewer) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChoice(found);
    } else {
      restore(found.data);
    }
    // Once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    /** A copy older than the server's version: the owner must choose. */
    choice,
    /** The copy now in the form, until it is discarded. */
    restored,
    useDevice: () => choice && restore(choice.data),
    useServer: () => {
      copy.clear();
      setChoice(null);
    },
    /** After `onRestore` was undone by the form. */
    forgetRestored: () => setRestored(null),
    /** The server has the draft. */
    clear: copy.clear,
  };
}
