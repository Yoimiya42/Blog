import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Shared by the text-like controls. 16px on touch stops iOS from zooming. */
const fieldClass =
  "w-full min-w-0 rounded-control border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-faint focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive pointer-coarse:text-base";

function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(fieldClass, "h-9 pointer-coarse:h-11", className)}
      data-slot="input"
      {...props}
    />
  );
}

export { fieldClass, Input };
