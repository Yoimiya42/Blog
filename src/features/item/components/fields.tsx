"use client";

import type { ComponentProps, ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { useEarlyInput } from "@/lib/use-early-input";

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p className="mt-1.5 text-sm text-destructive" id={id}>
      {message}
    </p>
  ) : null;
}

export interface ControlProps {
  id: string;
  name: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

/** Ties a label, a hint, and an error to one control. */
export function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = `item-${name}`;

  return (
    <div>
      <label
        className="mb-1.5 block text-sm leading-none font-medium"
        htmlFor={id}
      >
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error
          ? `${id}-error`
          : hint
            ? `${id}-hint`
            : undefined,
      })}
      {hint && !error ? (
        <p className="mt-1.5 text-xs text-muted-foreground" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function TextField({
  name,
  label,
  hint,
  error,
  onText,
  ...input
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  onText: (value: string) => void;
} & Pick<ComponentProps<"input">, "inputMode" | "maxLength" | "value">) {
  const field = useEarlyInput<HTMLInputElement>(onText);

  return (
    <Field error={error} hint={hint} label={label} name={name}>
      {(props) => (
        <Input
          {...props}
          {...input}
          onChange={(event) => onText(event.target.value)}
          ref={field}
          type="text"
        />
      )}
    </Field>
  );
}
