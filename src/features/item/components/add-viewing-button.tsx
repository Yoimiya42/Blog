"use client";

import { CalendarPlus } from "lucide-react";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { isNetworkError } from "@/lib/local-copy";
import { useIsInteractive } from "@/lib/use-early-input";

import { addViewingAction } from "../server/item.actions";
import { today } from "../viewing-rows";

/**
 * Records that a finished work was seen again today, in one tap (FR-LIFE-14).
 * It asks nothing: a second tap adds no second viewing, and the entry form
 * deletes one.
 */
export function AddViewingButton({
  itemId,
  label,
}: {
  itemId: string;
  /** Says "again" in the words of the category. */
  label: string;
}) {
  // A tap before React listens would be lost without a sign.
  const interactive = useIsInteractive();
  const [pending, startTransition] = useTransition();

  function add() {
    startTransition(async () => {
      try {
        const result = await addViewingAction(itemId, today());
        toast(result.message, result.ok ? "success" : "error");
      } catch (error) {
        if (!isNetworkError(error)) throw error;
        toast("Not added. Check the connection and try again.", "error");
      }
    });
  }

  return (
    <Button
      aria-label={label}
      className="size-11 text-muted-foreground"
      disabled={!interactive || pending}
      onClick={add}
      size="icon"
      title={label}
      type="button"
      variant="ghost"
    >
      <CalendarPlus />
    </Button>
  );
}
