"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { Button, buttonVariants } from "@/components/ui/button";

import { useCardShown } from "./card-host";

const CLOSE_CLASS = "life-card__close size-11";

/**
 * Card frame (FR-LIFE-19). A native dialog, not the kit's: the kit renders
 * through a portal, and a card opened by its address must be in the HTML.
 * Without scripts it is an open dialog whose close control is a link.
 */
export function ItemDialog({
  path,
  listPath,
  over,
  title,
  children,
}: {
  /** The address of the card. */
  path: string;
  /** The category behind a card that was opened by its address. */
  listPath: string;
  /** True for a card opened from a page, which stays behind it. */
  over: boolean;
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const shown = useCardShown(path, over);
  const dialog = useRef<HTMLDialogElement>(null);
  const leaving = useRef(false);

  // Before paint, so the card never shows without its backdrop.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!shown || !element) return;
    leaving.current = false;
    // `showModal` refuses a dialog that the HTML already opened.
    element.removeAttribute("open");
    element.showModal();
    return () => {
      // The address already changed; the `close` event must not leave again.
      leaving.current = true;
    };
  }, [shown]);

  // The framework keeps the title of the page below an intercepted route.
  useEffect(() => {
    if (!shown || !over) return;
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [over, shown, title]);

  if (!shown) return null;

  /** Escape, the button, and the backdrop all end in one `close` event. */
  function leave() {
    if (leaving.current) return;
    leaving.current = true;
    if (over) router.back();
    else router.push(listPath, { scroll: false });
  }

  return (
    <dialog
      aria-label={title}
      className="life-card"
      onClick={(event) => {
        // The backdrop belongs to the dialog; its content fills the rest.
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      onClose={leave}
      open={!over}
      ref={dialog}
    >
      <div className="life-card__in">
        {over ? (
          <Button
            aria-label="关闭"
            className={CLOSE_CLASS}
            onClick={() => dialog.current?.close()}
            size="icon"
            title="关闭"
            type="button"
            variant="ghost"
          >
            <X aria-hidden />
          </Button>
        ) : (
          <Link
            aria-label="关闭"
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: CLOSE_CLASS,
            })}
            href={listPath}
            scroll={false}
            title="关闭"
          >
            <X aria-hidden />
          </Link>
        )}
        {children}
      </div>
    </dialog>
  );
}
