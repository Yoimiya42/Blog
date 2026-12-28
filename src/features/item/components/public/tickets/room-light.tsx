"use client";

import { useEffect, useRef } from "react";

const SAMPLE = 12;

/**
 * The colour a person would name a poster by: its pixels, weighted by how
 * colourful they are. Null while the image loads, or when it cannot be read.
 */
function colourOf(image: HTMLImageElement): string | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE;
  canvas.height = SAMPLE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  try {
    context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
    const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE);
    const sum = [0, 0, 0];
    let weights = 0;
    for (let at = 0; at < data.length; at += 4) {
      const pixel = [data[at], data[at + 1], data[at + 2]];
      const weight = Math.max(...pixel) - Math.min(...pixel) + 8;
      pixel.forEach((value, channel) => (sum[channel] += value * weight));
      weights += weight;
    }
    return `rgb(${sum.map((value) => Math.round(value / weights)).join(" ")})`;
  } catch {
    return null;
  }
}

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
      const colour = image && colourOf(image);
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
