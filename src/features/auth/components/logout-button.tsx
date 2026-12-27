"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "../auth-client";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);

    try {
      await authClient.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      aria-label={pending ? "Signing out" : "Sign out"}
      className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60"
      disabled={pending}
      onClick={signOut}
      type="button"
    >
      <LogOut aria-hidden className="size-4" />
      <span className="hidden lg:inline">
        {pending ? "Signing out…" : "Sign out"}
      </span>
    </button>
  );
}
