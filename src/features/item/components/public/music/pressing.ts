/** How a playlist is pressed on a record (Issue #234). Drawn 1000 units wide. */

const SONGS_PER_SIDE = 7;
const OUTER = 490;
const INNER = 205;
const GAP = 7;
/** A song without a length, in seconds. */
const USUAL_LENGTH = 240;

export interface Band {
  outer: number;
  inner: number;
}

/** Even sides of seven songs at most. */
export function toSides<Song>(songs: readonly Song[]): Song[][] {
  const count = Math.ceil(songs.length / SONGS_PER_SIDE);
  const size = Math.ceil(songs.length / count);
  return Array.from({ length: count }, (_, side) =>
    songs.slice(side * size, (side + 1) * size),
  ).filter((side) => side.length > 0);
}

export const sideName = (side: number): string =>
  String.fromCharCode(65 + side);

/** Seconds in `4:36`; null for a blank. */
export function toSeconds(length: string): number | null {
  if (length === "") return null;
  const [minutes, seconds] = length.split(":").map(Number);
  return minutes * 60 + seconds;
}

/**
 * One band per song, from the rim inwards, as wide as the song is long. The
 * extremes are cut, so that a symphony leaves room for a song.
 */
export function toBands(lengths: readonly (number | null)[]): Band[] {
  const seconds = lengths.map((length) => length ?? USUAL_LENGTH);
  const mean = seconds.reduce((sum, value) => sum + value, 0) / seconds.length;
  const widths = seconds.map((value) =>
    Math.min(mean * 2.2, Math.max(mean * 0.5, value)),
  );
  const total = widths.reduce((sum, value) => sum + value, 0);
  const room = OUTER - INNER - GAP * (widths.length - 1);

  let edge = OUTER;
  return widths.map((width) => {
    const outer = edge;
    const inner = outer - (width / total) * room;
    edge = inner - GAP;
    return { outer, inner };
  });
}

/** The arm turns on a point at the upper right of the record. */
export const PIVOT = { x: 1010, y: 90 };
export const ARM = 610;
export const ARM_AT_REST = -7;

/** Degrees that put the needle `radius` from the centre; 0 hangs straight. */
export function armAngle(radius: number): number {
  const x = 500 - PIVOT.x;
  const y = 500 - PIVOT.y;
  const reach = Math.hypot(x, y);
  const degrees = (angle: number) => (angle * 180) / Math.PI;
  return (
    degrees(Math.atan2(y, x)) -
    degrees(
      Math.acos((reach ** 2 + ARM ** 2 - radius ** 2) / (2 * reach * ARM)),
    ) -
    90
  );
}
