"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

import {
  ARM,
  ARM_AT_REST,
  armAngle,
  PIVOT,
  sideName,
  type Band,
} from "./pressing";

export interface Track extends Band {
  id: string;
  title: string;
  cover: { url: string; srcSet: string } | null;
}

/**
 * The record beside its songs (Issue #234). `children` is the whole list, which
 * works without this. A song that is pointed at or focused moves the arm to its
 * band, and a band leads to its song. The record is silent (ADR-0046).
 */
export function Turntable({
  title,
  sides,
  children,
}: {
  title: string;
  sides: Track[][];
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);
  const [cued, setCued] = useState<string | null>(null);
  // Each song turns the record once, so its label always ends upright.
  const [turns, setTurns] = useState(0);
  const tracks = sides[side];
  const track = tracks.find(({ id }) => id === cued);
  const cover = (track ?? tracks[0]).cover;

  function cue(id: string | undefined) {
    if (!id || id === cued) return;
    const found = sides.findIndex((songs) =>
      songs.some((song) => song.id === id),
    );
    if (found < 0) return;
    setSide(found);
    setCued(id);
    setTurns(turns + 1);
  }
  const cueFrom = (target: EventTarget) => {
    if (target instanceof Element) {
      cue(target.closest<HTMLElement>("[data-song]")?.dataset.song);
    }
  };

  useEffect(() => {
    const song = root.current?.querySelector(`[data-song="${cued}"]`);
    song?.setAttribute("data-cued", "");
    return () => {
      song?.removeAttribute("data-cued");
    };
  }, [cued]);

  // Beside the list, the record shows the side that is being read.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (isIntersecting)
            setSide(Number((target as HTMLElement).dataset.side));
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    if (matchMedia("(min-width: 62.5rem)").matches) {
      root.current
        ?.querySelectorAll("[data-side]")
        .forEach((section) => observer.observe(section));
    }
    return () => observer.disconnect();
  }, []);

  function goTo(id: string) {
    cue(id);
    const song = root.current?.querySelector(`[data-song="${id}"]`);
    song?.scrollIntoView({ block: "nearest" });
    song?.querySelector("a")?.focus({ preventScroll: true });
  }

  return (
    <div
      className="record"
      onFocus={(event) => cueFrom(event.target)}
      onPointerOver={(event) => cueFrom(event.target)}
      ref={root}
    >
      <div className="record__stand">
        <div aria-hidden="true" className="record__deck">
          {/* The key replaces the disc, which plays the turn to its other side. */}
          <div className="record__disc" key={side}>
            <svg viewBox="0 0 1000 1000">
              {tracks.map(({ id, outer, inner, title: name }) => (
                <circle
                  cx="500"
                  cy="500"
                  data-on={id === cued || undefined}
                  key={id}
                  onClick={() => goTo(id)}
                  onPointerEnter={() => cue(id)}
                  r={(outer + inner) / 2}
                  strokeWidth={outer - inner}
                >
                  <title>{name}</title>
                </circle>
              ))}
            </svg>
            <span className="record__grooves" />
            <span
              className="record__turning"
              style={{ "--turns": `${turns * 360}deg` } as CSSProperties}
            >
              <span className="record__label">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element -- fixed widths (ADR-0021)
                  <img
                    alt=""
                    sizes="14rem"
                    src={cover.url}
                    srcSet={cover.srcSet}
                  />
                ) : (
                  <>
                    <strong>{title}</strong>
                    <span>{sideName(side)} 面</span>
                  </>
                )}
              </span>
            </span>
            <span className="record__shine" />
            <span className="record__pin" />
          </div>
          <span
            className="record__arm"
            style={
              {
                "--x": `${PIVOT.x / 10}%`,
                "--y": `${PIVOT.y / 10}%`,
                "--long": `${ARM / 10}%`,
                "--angle": `${track ? armAngle(track.outer - 2) : ARM_AT_REST}deg`,
              } as CSSProperties
            }
          >
            <svg viewBox="-70 -110 140 740">
              <circle className="record__joint" r="40" />
              <circle className="record__cap" r="17" />
              <rect
                className="record__cap"
                height="56"
                rx="4"
                width="30"
                x="-15"
                y="-100"
              />
              <rect
                className="record__tube"
                height="550"
                width="8"
                x="-4"
                y="-48"
              />
              <path className="record__head" d="M-12 494h24l-4 100h-16z" />
              <path className="record__joint" d="M-4 594h8l-4 16z" />
            </svg>
          </span>
        </div>
        {sides.length > 1 ? (
          <Button
            className="record__flip"
            onClick={() => {
              setSide((side + 1) % sides.length);
              setCued(null);
            }}
            type="button"
            variant="ghost"
          >
            <RefreshCw aria-hidden="true" />
            翻到 {sideName((side + 1) % sides.length)} 面
          </Button>
        ) : null}
      </div>
      <div className="record__sleeve">{children}</div>
    </div>
  );
}
