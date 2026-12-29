/** Where a work stands on a poster. */
export interface Place {
  /** Works on the same line. */
  across: number;
  /** The line, from 0. */
  line: number;
}

/** Lines of `most` works or one fewer where that fills them all, the fullest last. */
function spread(count: number, most: number): number[] {
  const lines = Math.ceil(count / most);
  return Array.from({ length: lines }, (_, line) =>
    Math.floor((count + line) / lines),
  );
}

function headline(count: number, most: number): number[] {
  if (count < 3) return Array.from({ length: count }, () => 1);
  // Four works leave one over, which joins the line of two.
  if (count === 4) return [1, 3];
  return [1, 2, ...spread(count - 3, most)];
}

/**
 * Lines of a poster (Issue #235) that leave no gap, for any number of works.
 * With ranks it is a festival bill: the first alone, then two, then up to
 * `most` a line. No line holds fewer works than the one above it, and the
 * styles make no line taller, so a work is never larger than a better one.
 */
export function linesOf(count: number, most: number, ranked: boolean): Place[] {
  const sizes = ranked ? headline(count, most) : spread(count, most);
  return sizes.flatMap((across, line) =>
    Array.from({ length: across }, () => ({ across, line })),
  );
}
