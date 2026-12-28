"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { LifeCategory } from "@/config/content-types";

import { listPath, type ItemListParams } from "../../list-query";

export interface FilterControl {
  name: Exclude<keyof ItemListParams, "page">;
  label: string;
  options: { value: string; label: string }[];
}

/**
 * Filters and order of a category (FR-LIFE-06). The address holds the choice,
 * so a list can be shared, reloaded, and kept behind a card. A choice applies
 * at once and returns to the first page; without scripts a button sends it.
 */
export function ItemFilterBar({
  category,
  controls,
  params,
  isFiltered,
}: {
  category: LifeCategory;
  controls: FilterControl[];
  /** The choice in the address. A new one starts at the first page. */
  params: ItemListParams;
  isFiltered: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const applied = listPath(category, params);
  // The choice shows before its list arrives, and Back resets it.
  const [choice, setChoice] = useState({ applied, params });
  if (choice.applied !== applied) setChoice({ applied, params });

  function apply(next: ItemListParams) {
    setChoice({ applied, params: next });
    startTransition(() => {
      router.push(listPath(category, next), { scroll: false });
    });
  }

  useEffect(() => {
    // A choice made before React took over fired no handler.
    const early = { ...params };
    for (const { name } of controls) {
      const field = form.current?.elements.namedItem(name);
      if (field instanceof HTMLSelectElement) early[name] = field.value;
    }
    const path = listPath(category, early);
    if (path !== applied) router.push(path, { scroll: false });
    // Once, when the controls become interactive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form
      action={listPath(category)}
      aria-busy={pending}
      aria-label="筛选和排序"
      autoComplete="off"
      className="life-filter"
      ref={form}
    >
      {controls.map(({ name, label, options }) => (
        <NativeSelect
          aria-label={label}
          key={name}
          name={name}
          onChange={(event) =>
            apply({ ...choice.params, [name]: event.target.value })
          }
          value={choice.params[name]}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      ))}
      <noscript>
        <Button type="submit" variant="outline">
          应用
        </Button>
      </noscript>
      {isFiltered ? (
        <Link
          className={buttonVariants({
            variant: "ghost",
            className: "life-filter__clear",
          })}
          href={listPath(category, { sort: params.sort })}
          // The link goes with the filters; keep the keyboard in place.
          onClick={() => form.current?.querySelector("select")?.focus()}
          scroll={false}
        >
          <X aria-hidden />
          清除筛选
        </Link>
      ) : null}
    </form>
  );
}
