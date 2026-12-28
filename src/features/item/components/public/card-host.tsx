"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface Behind {
  path: string;
  list: ReactNode;
}

interface OpenCard {
  path: string;
  /** The list keeps its scroll position only under an intercepted card. */
  over: boolean;
}

/**
 * What the category page and the card slot must know of each other. The
 * framework keeps them apart, and four of its defaults break ADR-0047 (#185):
 * the title, a second card, the filters, and the order of events on Forward.
 */
const CardContext = createContext<{
  fullShown: boolean;
  setFullShown: (shown: boolean) => void;
  behind: Behind | null;
  setBehind: (behind: Behind) => void;
  noteOpen: (card: OpenCard) => void;
}>({
  fullShown: false,
  setFullShown: () => {},
  behind: null,
  setBehind: () => {},
  noteOpen: () => {},
});

/** Wraps the page and the card slot of the `/life` layout. */
export function CardHost({ children }: { children: ReactNode }) {
  const [fullShown, setFullShown] = useState(false);
  const [behind, setBehind] = useState<Behind | null>(null);
  const lastCard = useRef<OpenCard | null>(null);
  const pathname = usePathname();

  // Focus returns to the entry however its card was closed: a button, Escape,
  // or Back. The browser does so only for a dialog that is closed in place.
  useEffect(() => {
    const card = lastCard.current;
    if (card === null || card.path === pathname) return;
    lastCard.current = null;
    document
      .querySelector<HTMLElement>(`[data-entry="${CSS.escape(card.path)}"]`)
      ?.focus({ preventScroll: card.over });
  }, [pathname]);

  const value = useMemo(
    () => ({
      fullShown,
      setFullShown,
      behind,
      setBehind,
      noteOpen: (card: OpenCard) => {
        lastCard.current = card;
      },
    }),
    [behind, fullShown],
  );

  return <CardContext value={value}>{children}</CardContext>;
}

/**
 * Whether a card may show. The slot keeps a card after its address is left,
 * and it also renders one beside a card that is part of the page.
 */
export function useCardShown(path: string, over: boolean): boolean {
  const { fullShown, setFullShown, noteOpen } = useContext(CardContext);
  const shown = usePathname() === path && !(over && fullShown);

  useLayoutEffect(() => {
    if (over) return;
    setFullShown(true);
    return () => setFullShown(false);
  }, [over, setFullShown]);

  useEffect(() => {
    if (shown) noteOpen({ path, over });
  }, [noteOpen, over, path, shown]);

  return shown;
}

/**
 * Keeps the last list shown at its own address while a card is over it: the
 * framework renders the list again without its query. On Forward the new list
 * arrives before the address changes, so its query must match the address too.
 */
export function KeepBehindCard({
  path,
  query,
  children,
}: {
  path: string;
  /** The query values that chose this list; blank for an absent one. */
  query: Record<string, string>;
  children: ReactNode;
}) {
  const params = useSearchParams();
  const own =
    usePathname() === path &&
    Object.entries(query).every(
      ([name, value]) => (params.get(name) ?? "") === value,
    );
  const { behind, setBehind } = useContext(CardContext);

  useEffect(() => {
    if (own) setBehind({ path, list: children });
  }, [own, path, children, setBehind]);

  return !own && behind?.path === path ? behind.list : children;
}
