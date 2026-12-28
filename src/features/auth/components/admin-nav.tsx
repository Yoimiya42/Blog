"use client";

import {
  Clapperboard,
  FileText,
  ImageIcon,
  LayoutGrid,
  MessageSquareText,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Overview", icon: LayoutGrid },
  { href: "/admin/posts", label: "Posts", icon: FileText },
  { href: "/admin/moments", label: "Moments", icon: MessageSquareText },
  { href: "/admin/life", label: "Life list", icon: Clapperboard },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

/** The overview is a prefix of every admin address, so it matches exactly. */
export function isCurrentPage(href: string, pathname: string): boolean {
  return (
    pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))
  );
}

/** Editing or previewing a post and editing an entry use the bottom of the
 * screen themselves. */
export function hidesTabBar(pathname: string): boolean {
  return /^\/admin\/(posts|life)\/./.test(pathname);
}

/** Navigation in the header, from tablet width up. */
export function AdminHeaderNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin"
      className="hidden min-w-0 flex-1 gap-1 overflow-x-auto md:flex"
    >
      {PAGES.map(({ href, label }) => (
        <Link
          aria-current={isCurrentPage(href, pathname) ? "page" : undefined}
          className="flex min-h-11 shrink-0 items-center rounded-control px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:text-foreground"
          href={href}
          key={href}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** The same pages within reach of the thumb on a phone (FR-ADMIN-31). */
export function AdminTabBar() {
  const pathname = usePathname();
  if (hidesTabBar(pathname)) return null;

  return (
    <nav
      aria-label="Admin"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-border bg-background md:hidden"
    >
      {PAGES.map(({ href, label, icon: Icon }) => (
        <Link
          aria-current={isCurrentPage(href, pathname) ? "page" : undefined}
          className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          href={href}
          key={href}
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
