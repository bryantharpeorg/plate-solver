// How a mosaic lies on the sky, as the console says it (101 FR-023): what the page asks, what is drawn of the answers,
// and the size they give. Pure, like the guide.
import type { MosaicAnswer, PlanView } from "./api";
import type { Grid } from "./mosaic";
import { degrees } from "./words";

/** Times are asked for to five minutes, so that the minute going by asks nothing new. */
const ROUND_S = 300;
const round = (t: number) => Math.round(t / ROUND_S) * ROUND_S;

/** How a mosaic of these columns and rows would lie, photographed between these times; without an end, about then. */
export function question(
  { around, columns, rows }: Pick<Grid, "around" | "columns" | "rows">,
  from: number,
  until?: number,
) {
  const at = round(from);
  const to = until == null ? "" : `&until=${Math.max(at + ROUND_S, round(until))}`;
  return `/api/imaging/plan/mosaic?target=${encodeURIComponent(around)}&columns=${columns}&rows=${rows}&from=${at}${to}`;
}

/** The size of the clean picture, arcminutes across and down: from two degrees on, both sides in degrees. */
export const sizeOf = ([w, h]: [number, number]) =>
  Math.max(w, h) >= 120 ? `${degrees(w / 60)} × ${degrees(h / 60)}` : `${Math.round(w)}′ × ${Math.round(h)}′`;

/** For the time a mosaic's panels take, from the first to the last; where they get none, about `from`. */
export const questionFor = (
  grid: Pick<Grid, "around" | "columns" | "rows">,
  { start, end }: { start: number | null; end: number | null },
  from: number,
) => question(grid, start ?? from, start == null ? undefined : end!);

/** Kept in the order they came: the last one that fits is the latest. */
const last = (answers: Record<string, MosaicAnswer>, fits: (path: string, a: MosaicAnswer) => boolean) =>
  Object.entries(answers)
    .filter(([path, a]) => fits(path, a))
    .at(-1)?.[1];

/** What the panels of a target are counted from: the answer to a question with no end. */
export const proposal = (answers: Record<string, MosaicAnswer>, around: string) =>
  last(answers, (path, a) => a.target === around && !path.includes("&until="));

/**
 * The latest answer for a mosaic of this target with these columns and rows: of those for a time its panels took, if
 * there is one. The one the panels are counted from is asked again and again, and is no size for any time.
 */
export const latest = (answers: Record<string, MosaicAnswer>, grid: Grid) =>
  last(answers, (path, a) => path.includes("&until=") && sameGrid(a, grid)) ??
  last(answers, (_, a) => sameGrid(a, grid));
const sameGrid = (a: MosaicAnswer, { around, columns, rows }: Grid) =>
  a.target === around && a.columns === columns && a.rows === rows;

/** For how long the panels were asked for. */
const long = (path: string) => {
  const asked = new URLSearchParams(path.slice(path.indexOf("?")));
  return Number(asked.get("until")) - Number(asked.get("from"));
};

/**
 * What stands for a question: its own answer and, until that is there for a question about some time, the answer for
 * the time nearest to it. Beside it the page asks about two nights of half the time, so the latest may be that one.
 */
function standsFor(answers: Record<string, MosaicAnswer>, grid: Grid, asks: string) {
  if (answers[asks] != null || !asks.includes("&until=")) return answers[asks];
  const timed = Object.entries(answers).filter(([path, a]) => path.includes("&until=") && sameGrid(a, grid));
  const off = ([path]: [string, MosaicAnswer]) => Math.abs(long(path) - long(asks));
  // Of two that are as near, the later one.
  return timed.sort((a, b) => off(b) - off(a)).at(-1)?.[1];
}

/** How a mosaic is drawn: the frame's up, the cell, and the clean picture where that is known for its size. */
export interface Lying {
  angle: number;
  cell: [number, number];
  covers?: [number, number];
}

/**
 * By its typed step or its fixed grid; else as the console's list says of a mosaic of this size, else as it answered
 * `asks`, the question for the time it takes now, and until it has, as it answered for the nearest time. Without either
 * it is drawn in the cell it has, or its target's, and no size is said of it: that is only said for the grid it was
 * given for.
 */
export function lying(
  answers: Record<string, MosaicAnswer>,
  grid: Grid,
  plan?: PlanView | null,
  asks?: string | null,
): Lying | undefined {
  const sized = (angle: number, cell: [number, number]): Lying => ({
    angle,
    cell,
    covers: [grid.columns * cell[0], grid.rows * cell[1]],
  });
  if (grid.step) return sized(0, [grid.step, grid.step]);
  if (grid.laid?.fixed) return sized(grid.laid.angle, grid.laid.step);
  const listed = plan?.mosaics?.find(
    (m) => m.name === grid.around && m.columns === grid.columns && m.rows === grid.rows,
  )?.grid;
  if (listed != null) return sized(listed.angle_deg, listed.step_arcmin);
  const answered = (asks != null ? standsFor(answers, grid, asks) : undefined) ?? latest(answers, grid);
  if (answered != null)
    return { angle: answered.grid.angle_deg, cell: answered.grid.step_arcmin, covers: answered.covers_arcmin };
  if (grid.laid != null) return { angle: grid.laid.angle, cell: grid.laid.step };
  const about = proposal(answers, grid.around)?.grid;
  return about && { angle: about.angle_deg, cell: about.step_arcmin };
}
