"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { isNetworkError, removeLocalCopy } from "@/lib/local-copy";

import { deleteItemAction } from "../server/item.actions";
import { itemCopyKey } from "./item-local-copy";

/**
 * Asks once, so one stray tap cannot delete an entry (FR-ADMIN-12).
 * `returnTo` leaves the page after the delete, as on the edit page.
 */
export function DeleteItemButton({
  itemId,
  returnTo,
}: {
  itemId: string;
  returnTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      try {
        const result = await deleteItemAction(itemId);
        removeLocalCopy(itemCopyKey(itemId));
        toast(result.message, result.ok ? "success" : "error");
        if (returnTo) router.push(returnTo);
      } catch (error) {
        // Rethrown, a lost connection would replace the page, and with it any
        // unsaved edit, with an error.
        if (!isNetworkError(error)) throw error;
        toast("Not deleted. Check the connection and try again.", "error");
      }
    });
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label="Delete entry"
          className="size-11 text-muted-foreground hover:text-destructive"
          size="icon"
          title="Delete entry"
          type="button"
          variant="ghost"
        >
          <Trash2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-3">
        <p className="text-sm" role="alert">
          Delete this entry? It leaves the life list.
        </p>
        <div className="mt-3 flex justify-end">
          <Button
            disabled={pending}
            onClick={remove}
            type="button"
            variant="destructive"
          >
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
