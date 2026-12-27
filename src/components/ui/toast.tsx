"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Toast as ToastPrimitive } from "radix-ui";
import { useEffect, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

type ToastTone = "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const MAX_VISIBLE = 3;
const EMPTY: ToastItem[] = [];

let items: ToastItem[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows a transient message in the admin toaster. Callable from any client code. */
export function toast(message: string, tone: ToastTone = "success") {
  items = [...items, { id: nextId++, message, tone }].slice(-MAX_VISIBLE);
  emit();
}

function dismiss(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

/** Mirrors `FLASH_COOKIE` in `src/lib/flash.ts`, which is server-only. */
const FLASH_COOKIE = "admin-flash";

function takeFlash(): string | null {
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${FLASH_COOKIE}=`));
  if (!entry) return null;

  document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/admin; SameSite=Strict`;
  try {
    return decodeURIComponent(entry.slice(FLASH_COOKIE.length + 1));
  } catch {
    return null;
  }
}

/**
 * Shows the message a redirecting Server Action left, once. Returns whether
 * there was one. The toaster checks on every path change; a redirect back to
 * the same path changes no path, so its page calls this when its server data
 * changes.
 */
export function showFlash(): boolean {
  const message = takeFlash();
  if (!message) return false;
  toast(message);

  return true;
}

/** Mounted once in the admin shell. Also shows flashes left by redirects. */
export function Toaster() {
  const list = useSyncExternalStore(
    subscribe,
    () => items,
    () => EMPTY,
  );
  const pathname = usePathname();

  // A redirecting action that lands on a new path leaves its message here.
  useEffect(() => {
    showFlash();
  }, [pathname]);

  return (
    <ToastPrimitive.Provider duration={4000} swipeDirection="right">
      {list.map((item) => (
        <ToastPrimitive.Root
          className={cn(
            "ui-motion flex items-center gap-2.5 rounded-container border border-border bg-popover py-2.5 pr-2 pl-3.5 text-sm text-popover-foreground shadow-lg",
            "data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x) data-[swipe=end]:hidden",
          )}
          key={item.id}
          onOpenChange={(open) => {
            if (!open) dismiss(item.id);
          }}
          type={item.tone === "error" ? "foreground" : "background"}
        >
          {item.tone === "error" ? (
            <CircleAlert
              aria-hidden
              className="size-4 shrink-0 text-destructive"
            />
          ) : (
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
          )}
          <ToastPrimitive.Title className="min-w-0 flex-1">
            {item.message}
          </ToastPrimitive.Title>
          <ToastPrimitive.Close
            aria-label="Dismiss"
            className="flex size-7 shrink-0 pointer-coarse:size-11 items-center justify-center rounded-control text-faint hover:bg-muted hover:text-foreground"
          >
            <X aria-hidden className="size-3.5" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport // At the top on a phone: the tab bar, the editor toolbar, and the
        // keyboard own the bottom.
        className="fixed right-4 bottom-4 z-[100] max-md:top-[calc(var(--visible-top,0px)+1rem)] max-md:bottom-auto pointer-coarse:top-[calc(var(--visible-top,0px)+1rem)] pointer-coarse:bottom-auto flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none"
      />
    </ToastPrimitive.Provider>
  );
}
