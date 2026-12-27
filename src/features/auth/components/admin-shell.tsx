import Link from "next/link";
import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/toast";

import { AdminHeaderNav, AdminTabBar } from "./admin-nav";
import { LogoutButton } from "./logout-button";

/** `search` is the command palette, injected by the admin layout. */
export function AdminShell({
  children,
  search,
}: {
  children: ReactNode;
  search?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-muted text-foreground" data-admin-canvas>
      <header
        className="sticky top-0 z-20 border-b border-border bg-background"
        data-focus-hide
        data-glass
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 md:px-8">
          <Link
            className="flex min-h-11 shrink-0 items-center font-semibold"
            href="/admin"
          >
            Admin
          </Link>

          <AdminHeaderNav />

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {search}
            <Link
              className="hidden min-h-11 items-center rounded-control px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground lg:flex"
              href="/blog"
            >
              View site
            </Link>

            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl min-w-0 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-16">
        {children}
      </main>
      <AdminTabBar />
      <Toaster />
    </div>
  );
}
