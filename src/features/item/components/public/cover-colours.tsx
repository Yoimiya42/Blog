"use client";

import { useEffect, useRef } from "react";

import { colourOf } from "./cover-colour";

/**
 * Gives every `of` element beside it the colour of the cover inside, as
 * `--cover`. The styles have a plain colour for the time before, and for an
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
        const colour = image && colourOf(image);
        if (colour) element.style.setProperty("--cover", colour);
      };
      paint();
      image?.addEventListener("load", paint, { once: true });
    }
  }, [of]);

  return <span hidden ref={marker} />;
}
