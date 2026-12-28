"use client";

import { useEffect, useRef } from "react";

import { colourOf } from "../cover-colour";

/** Gives each spine the colour of its cover. Before that it is plain paper. */
export function SpineColours() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const spines = marker.current?.parentElement?.querySelectorAll(".spine");
    for (const spine of spines ?? []) {
      const image = spine.querySelector("img");
      const paint = () => {
        const colour = image && colourOf(image);
        if (colour) (spine as HTMLElement).style.setProperty("--cover", colour);
      };
      paint();
      image?.addEventListener("load", paint, { once: true });
    }
  }, []);

  return <span hidden ref={marker} />;
}
