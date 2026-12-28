import { ListOrdered, Plus, Rows3 } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

const VIEWS = {
  entries: {
    label: "Entries",
    href: "/admin/life",
    icon: Rows3,
    add: "New entry",
    addHref: "/admin/life/new",
  },
  collections: {
    label: "Collections",
    href: "/admin/life/lists",
    icon: ListOrdered,
    add: "New collection",
    addHref: "/admin/life/lists/new",
  },
} as const;

/** Heading of the two life list pages in the admin, and the way between them. */
export function LifeAdminHead({ view }: { view: keyof typeof VIEWS }) {
  const current = VIEWS[view];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Life list</h1>
        <Link className={buttonVariants()} href={current.addHref}>
          <Plus />
          {current.add}
        </Link>
      </div>
      <nav aria-label="Life list" className="mt-4 flex gap-2">
        {Object.values(VIEWS).map((one) => (
          <Link
            aria-current={one === current ? "page" : undefined}
            className={buttonVariants({
              variant: one === current ? "secondary" : "ghost",
              size: "sm",
            })}
            href={one.href}
            key={one.href}
          >
            <one.icon aria-hidden />
            {one.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
