/* eslint-disable @next/next/no-img-element -- Cloudflare Images serves fixed widths (ADR-0021). */
import type { LifeCategory } from "@/config/content-types";

import type { PublicItem } from "../../server/public-item.service";

/**
 * Every cover has the same frame, so nothing moves while an image loads. An
 * entry without one shows its title in the frame. The title beside it names
 * the entry, so the cover stays silent for screen readers.
 */
export function ItemCover({
  item,
  sizes,
  eager = false,
  framed = false,
  category,
}: {
  item: PublicItem;
  sizes: string;
  eager?: boolean;
  /** Keeps the frame of a song without a cover, where nothing else names it. */
  framed?: boolean;
  category: LifeCategory;
}) {
  const { cover } = item;
  const isMusic = category === "music";
  // Most songs have no cover, and an empty frame says nothing about them.
  if (isMusic && !cover && !framed) return null;

  return (
    <div className={isMusic ? "life-cover life-cover--square" : "life-cover"}>
      {cover ? (
        <img
          alt=""
          decoding="async"
          height={cover.height}
          loading={eager ? "eager" : "lazy"}
          sizes={sizes}
          src={cover.url}
          srcSet={cover.srcSet}
          width={cover.width}
        />
      ) : (
        <span aria-hidden="true" className="life-cover__placeholder">
          {item.title}
        </span>
      )}
    </div>
  );
}
