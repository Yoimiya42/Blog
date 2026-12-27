"use client";

import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { isActionRedirect, isNetworkError } from "@/lib/local-copy";

import { deletePostAction } from "../server/post.actions";
import { removePostCopy } from "./post-local-copy";
import { SubmitButton } from "./submit-button";

interface DeletePostButtonProps {
  postId: string;
  title: string;
}

/** Two steps, so one stray click cannot delete a post. */
export function DeletePostButton({ postId, title }: DeletePostButtonProps) {
  async function remove() {
    try {
      await deletePostAction(postId);
      removePostCopy(postId);
    } catch (error) {
      // Without a connection the post still exists, and so must its copy.
      if (isNetworkError(error)) {
        toast("Not deleted. Check your connection.", "error");
        return;
      }
      if (isActionRedirect(error)) removePostCopy(postId);
      throw error;
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label="Delete post"
          className="size-11 text-muted-foreground hover:text-destructive"
          size="icon"
          title="Delete post"
          type="button"
          variant="ghost"
        >
          <Trash2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <form action={remove}>
          <p className="text-sm" role="alert">
            Delete “{title}”? It leaves the admin and the public site.
          </p>
          <div className="mt-3 flex justify-end">
            <SubmitButton
              label="Delete"
              pendingLabel="Deleting…"
              tone="danger"
            />
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
