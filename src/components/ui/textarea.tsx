import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { fieldClass } from "./input";

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(fieldClass, "min-h-20 resize-y py-2", className)}
      data-slot="textarea"
      {...props}
    />
  );
}

export { Textarea };
