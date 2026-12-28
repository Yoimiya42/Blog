/**
 * How much the owner loves a game (Issue #233). Pure, so the page and its tests
 * share it.
 */

const PER_POINT = 1.75;
const HOURS_BONUS = 0.2;
const FULL_BONUS_HOURS = 500;

/**
 * Area of a tile. The score decides it: scores cluster between 7 and 10, so
 * one point more is 1.75 times the area. Hours only separate equal scores, by
 * 20% at most, so no amount of play lifts a 9 above a 10. A game without
 * comparable hours, long-running or unknown, sits in the middle.
 */
export function loveWeight(
  score: number,
  hours: number | null,
  isLongRunning: boolean,
): number {
  const played =
    hours === null || isLongRunning
      ? 0.5
      : Math.min(1, Math.log1p(hours) / Math.log1p(FULL_BONUS_HOURS));
  return PER_POINT ** (score - 6) * (1 + HOURS_BONUS * played);
}

/** In percent of the board. */
export interface Tile {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The worst proportion in a row of tiles; 1 is a square. */
function worstRatio(areas: readonly number[], side: number): number {
  const sum = areas.reduce((total, area) => total + area, 0);
  const depth = sum / side;
  return Math.max(
    ...areas.map((area) => {
      const length = area / depth;
      return Math.max(length / depth, depth / length);
    }),
  );
}

/**
 * Fills a board with one tile per weight, each as close to a square as the
 * others allow (squarified treemap). `weights` come largest first. `ratio` is
 * the width of the board over its height; the result is in percent, so the
 * browser measures nothing.
 */
export function layOut(weights: readonly number[], ratio: number): Tile[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const board = { x: 0, y: 0, width: ratio, height: 1 };
  const areas = weights.map((weight) => (weight / total) * ratio);
  const tiles: Tile[] = [];

  for (let at = 0; at < areas.length;) {
    const isWide = board.width >= board.height;
    const side = isWide ? board.height : board.width;
    let size = 1;
    while (
      at + size < areas.length &&
      worstRatio(areas.slice(at, at + size + 1), side) <=
        worstRatio(areas.slice(at, at + size), side)
    ) {
      size += 1;
    }

    const row = areas.slice(at, at + size);
    const depth = row.reduce((sum, area) => sum + area, 0) / side;
    let offset = 0;
    for (const area of row) {
      const length = area / depth;
      tiles.push({
        left: ((board.x + (isWide ? 0 : offset)) / ratio) * 100,
        top: (board.y + (isWide ? offset : 0)) * 100,
        width: ((isWide ? depth : length) / ratio) * 100,
        height: (isWide ? length : depth) * 100,
      });
      offset += length;
    }
    if (isWide) {
      board.x += depth;
      board.width -= depth;
    } else {
      board.y += depth;
      board.height -= depth;
    }
    at += size;
  }

  return tiles;
}
