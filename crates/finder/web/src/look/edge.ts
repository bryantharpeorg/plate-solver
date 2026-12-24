// The sheet's top edge. Each screen gives its height at every point across the window, so
// the edge is a graph: of the star's size, of the target's height, or simply flat.

/** The window the picture shows through, in CSS pixels. */
export interface Box {
  w: number;
  h: number;
  /** The strip under the base line that the scale is printed on. */
  strip: number;
  /** The margin on either side. */
  m: number;
  /** There is room for bigger type: a tablet or a computer. */
  wide: boolean;
  /** The sheet stands beside the window instead of under it. */
  beside: boolean;
}

/** How far the edge stands above its base line at x. */
export type Height = (x: number, box: Box) => number;

export const flat: Height = () => 0;

/** Every edge has the same number of points, so one can turn into the next. */
const POINTS = 120;
/** The sheet goes on down far past the window, so nothing shows under its edge while the window changes height. */
const UNDER = 4000;

export const tidy = (v: number) => Math.round(v * 10) / 10;

export function cut(height: Height, box: Box): string {
  let d = `M-3 ${UNDER}`;
  for (let i = 0; i <= POINTS; i += 1) {
    const x = (i / POINTS) * box.w;
    d += `L${tidy(i === 0 ? -3 : i === POINTS ? box.w + 3 : x)} ${tidy(box.h - height(x, box))}`;
  }
  return `${d}L${box.w + 3} ${UNDER}Z`;
}

/**
 * Heights read from a list of values spread evenly from the left margin to the right one. The
 * first and last `past` of them lie outside the margins, so a hill runs on to the window's sides.
 */
export function through(values: number[], box: Box, past = 0): (x: number) => number {
  const last = values.length - 1;
  return (x) => {
    if (last < 0) return 0;
    const i = Math.min(last, Math.max(0, past + ((x - box.m) / (box.w - 2 * box.m)) * (last - 2 * past)));
    const j = Math.floor(i);
    const a = values[j]!;
    return a + ((values[j + 1] ?? a) - a) * (i - j);
  };
}
