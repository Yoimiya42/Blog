"use client";

import { useEffect, useRef } from "react";

import { colourOf } from "./cover-colour";

/**
 * Gives every `of` element beside it the colour of the cover inside, as
 * `--cover`, and a readable ink on it as `--cover-ink`. The styles have a plain colour for the time before, and for an
 * entry without a cover.
 */
export function CoverColours({ of }: { of: string }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const elements =
      marker.current?.parentElement?.querySelectorAll<HTMLElement>(of);
    for (const element of elements ?? []) {
      const image = element.querySelector("img");
      const paint = () => {
        const found = image && colourOf(image);
        if (!found) return;
        element.style.setProperty("--cover", found.colour);
        element.style.setProperty("--cover-ink", found.ink);
      };
      paint();
      image?.addEventListener("load", paint, { once: true });
    }
  }, [of]);

  return <span hidden ref={marker} />;
}
