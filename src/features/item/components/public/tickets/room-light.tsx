"use client";

import { useEffect, useRef } from "react";

import { colourOf } from "../cover-colour";

/**
 * The light of the room takes the colour of the film at hand: the ticket under
 * the pointer or the focus, or the one in the middle of a touch screen.
 * Without scripts the room keeps its own warm light.
 */
export function RoomLight() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const list = marker.current?.parentElement;
    if (!list) return;

    function look(target: EventTarget | null) {
      const image =
        target instanceof Element
          ? target.closest(".ticket")?.querySelector("img")
          : null;
      const colour = image && colourOf(image)?.colour;
      // On the root: the room is painted behind the header as well.
      if (colour) {
        document.documentElement.style.setProperty("--room-light", colour);
      }
    }
    const onLook = (event: Event) => look(event.target);
    list.addEventListener("pointerover", onLook);
    list.addEventListener("focusin", onLook);

    const middle = matchMedia("(hover: none)").matches
      ? new IntersectionObserver(
          (entries) =>
            entries.forEach((entry) => {
              if (entry.isIntersecting) look(entry.target);
            }),
          { rootMargin: "-45% 0px -45% 0px" },
        )
      : null;
    list.querySelectorAll(".ticket").forEach((one) => middle?.observe(one));

    return () => {
      list.removeEventListener("pointerover", onLook);
      list.removeEventListener("focusin", onLook);
      middle?.disconnect();
      document.documentElement.style.removeProperty("--room-light");
    };
  }, []);

  return <span hidden ref={marker} />;
}
