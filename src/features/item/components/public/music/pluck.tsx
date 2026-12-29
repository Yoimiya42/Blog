"use client";

import { useEffect, useRef } from "react";

const POINTS = 60;
const SECONDS = 1.8;
const STILL = "M0 10H100";

/** A string across its box. The pointer plucks it, and it dies away. */
export function Pluck() {
  const path = useRef<SVGPathElement>(null);

  useEffect(() => {
    const line = path.current;
    const strand = line?.closest("li");
    if (!line || !strand) return;
    let frame = 0;

    function pluck(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      cancelAnimationFrame(frame);
      const start = performance.now();
      const draw = (now: number) => {
        const time = (now - start) / 1000;
        if (time > SECONDS) return line!.setAttribute("d", STILL);
        const size = 8 * Math.exp(-time * 2.6);
        const points = Array.from({ length: POINTS + 1 }, (_, point) => {
          const part = point / POINTS;
          // The whole string and its third, as a real one moves.
          const swing =
            Math.sin(part * Math.PI) * Math.cos(time * 34) +
            0.35 * Math.sin(part * Math.PI * 3) * Math.cos(time * 71);
          return `${(part * 100).toFixed(2)} ${(10 + size * swing).toFixed(2)}`;
        });
        line!.setAttribute("d", `M${points.join("L")}`);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    }

    strand.addEventListener("pointerenter", pluck);
    return () => {
      cancelAnimationFrame(frame);
      strand.removeEventListener("pointerenter", pluck);
    };
  }, []);

  return (
    <svg
      aria-hidden="true"
      className="strand__string"
      preserveAspectRatio="none"
      viewBox="0 0 100 20"
    >
      <path d={STILL} ref={path} />
    </svg>
  );
}
