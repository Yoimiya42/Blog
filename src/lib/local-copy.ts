/**
 * Unsent admin text kept in this browser (FR-ADMIN-10, ADR-0045). Storage can
 * be blocked or full; every access then quietly does nothing, and the text
 * still lives on the page.
 */
const PREFIX = "unsaved:";
const WRITE_DELAY_MS = 400;

export interface LocalCopy<T> {
  /** Token of the server version the text was based on; blank for none. */
  version: string;
  /** When the copy was written, in epoch milliseconds. */
  at: number;
  data: T;
}

export function readLocalCopy<T>(
  key: string,
  isData: (value: unknown) => value is T,
): LocalCopy<T> | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return null;
    const copy = JSON.parse(raw) as Partial<LocalCopy<unknown>>;

    return typeof copy.version === "string" &&
      typeof copy.at === "number" &&
      isData(copy.data)
      ? { version: copy.version, at: copy.at, data: copy.data }
      : null;
  } catch {
    return null;
  }
}

export function removeLocalCopy(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing can be stored either.
  }
}

/**
 * Writes the latest text a moment after typing pauses, and at once when the
 * page is hidden: a phone may end a hidden page without another event.
 */
export function createLocalCopyKeeper<T>(key: string) {
  let pending: { version: string; data: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush(): void {
    clearTimeout(timer);
    if (!pending) return;
    const copy: LocalCopy<T> = { ...pending, at: Date.now() };
    pending = null;
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(copy));
    } catch {
      // Full or blocked: the server save is the only copy.
    }
  }

  function onVisibility(): void {
    if (document.visibilityState === "hidden") flush();
  }

  return {
    keep(version: string, data: T): void {
      pending = { version, data };
      clearTimeout(timer);
      timer = setTimeout(flush, WRITE_DELAY_MS);
    },

    clear(): void {
      clearTimeout(timer);
      pending = null;
      removeLocalCopy(key);
    },

    /** Returns the function that stops listening and writes what is left. */
    start(): () => void {
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        window.removeEventListener("pagehide", flush);
        document.removeEventListener("visibilitychange", onVisibility);
        flush();
      };
    },
  };
}

export type LocalCopyKeeper<T> = ReturnType<typeof createLocalCopyKeeper<T>>;

export const NOT_SENT = "Not sent. Your text is kept on this device.";

/** `fetch` rejects with a TypeError when a request never reached the server. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

/**
 * A server action that ends in `redirect()` rejects in the browser with this
 * digest. The action itself succeeded, so the text it carried is stored.
 */
export function isActionRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT;")
  );
}
