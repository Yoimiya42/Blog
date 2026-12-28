import type { ReactNode } from "react";

import { CardHost } from "@/features/item";

/** `card` is the parallel slot for a card opened over a page (ADR-0047). */
export default function LifeLayout({
  children,
  card,
}: {
  children: ReactNode;
  card: ReactNode;
}) {
  return (
    <CardHost>
      {children}
      {card}
    </CardHost>
  );
}
