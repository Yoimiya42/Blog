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

/**
 * Asks once, so one stray tap cannot delete anything. `returnTo` leaves the
 * page after the delete, as on an edit page.
 */
export function DeleteButton({
  label,
  question,
  copyKey,
  returnTo,
  onDelete,
}: {
  label: string;
  question: string;
  /** The unsent copy on this device, which goes with the record. */
  copyKey: string;
  returnTo?: string;
  onDelete: () => Promise<{ ok: boolean; message: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      try {
        const result = await onDelete();
        removeLocalCopy(copyKey);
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
          aria-label={label}
          className="size-11 text-muted-foreground hover:text-destructive"
          size="icon"
          title={label}
          type="button"
          variant="ghost"
        >
          <Trash2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-3">
        <p className="text-sm" role="alert">
          {question}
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
