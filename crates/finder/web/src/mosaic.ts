// A mosaic: several photographs side by side, for what is larger than the camera's frame. Here is its grid, what
// each of its panels gets, and how long they take together. Pure, like the guide.
import type { PlanItem, PlanMosaic, PlanMosaicRequest, PlanView } from "./api";

/** What the console allows for getting to a target, and the shortest photograph it still starts, in seconds. */
export const [GOING_S, LEAST_S] = [240, 300];
/** The longest time the console takes for one target. */
export const MOST_S = 43_200;
/** How many photographs fit on one night's list. Each panel is one. */
export const MOST_PANELS = 20;

/** A panel that does not get the full time: half of it, a quarter, which is enough for its stars, or none. */
export type Less = "half" | "stars" | "out";

export interface Grid {
  /** The target in its middle. */
  around: string;
  /** Panels from east to west, and from north to south. */
  columns: number;
  rows: number;
  /**
   * Those that get less than the others, by number: along each row from its east end, the north row first. One that
   * was photographed on an earlier night needs nothing any more.
   */
  less: Record<number, Less | "done">;
  /** Those that are finished, by number. One of them can still be taken again, and `less` then says how. */
  finished?: number[];
  /** Arcminutes from one panel to the next, both ways with north up, where someone has typed that; else 0. */
  step: number;
  /** Then how the console has laid it, or would. Not known yet for one it has not answered. */
  laid?: Laid;
  /** On how many nights each panel gets its time, when on more than one. */
  nights?: number;
  /** The nights each panel had before this one, by number. */
  before?: Record<number, number>;
  /** The console counts its nights (101 FR-020): a panel gets what is left of them, one night's time at the most. */
  counted?: boolean;
  /** Then the seconds each panel has stacked on all of its nights, by number. */
  sofar?: Record<number, number>;
  /** It was taken as two nights of half the time each, and that can be taken back. */
  halved?: boolean;
  /** `less` as it was asked for, where finished panels are marked done in it: another night brings them back. */
  marks?: Grid["less"];
}

/** A grid along the camera's own frame (101): its up, and the arcminutes from one panel to the next, across and down. */
export interface Laid {
  angle: number;
  step: [number, number];
  /** A photo has fixed it, or it came with the request. */
  fixed: boolean;
  /** When it can be photographed next, where the console holds it to hours. */
  window?: [number, number];
}

/** What another night left of a mosaic: the seconds each panel has that is not finished, by number. */
export type Had = Record<number, number>;

const between = (least: number, most: number, v: number) => Math.min(most, Math.max(least, v));

/**
 * The grid that holds all of a target, or the middle of one that is too large for a night, in the cells the console
 * gives for it. Of what fits one frame it is the surroundings that are wanted, so that gets a panel on every side.
 */
export function gridFor(
  { id, size: [long, short], pa }: { id: string; size: [number, number]; pa: number | null },
  laid: Laid,
  frame: [number, number],
  most = MOST_PANELS,
): Grid {
  const turn = (((pa ?? 0) - laid.angle) * Math.PI) / 180;
  // With no angle to go by it is drawn round, over the same area, and counts as that here too.
  const round = pa == null ? Math.sqrt(long * short) : null;
  const side = Math.min(...frame);
  const margin = Math.max(side / 20, 1.5);
  // So many panels cover as many cells and, past the outer ones, what the frame's shorter side holds beyond a cell. The
  // faintest rim can go: seven eighths of the target are enough.
  const along = (size: number, step: number) =>
    between(1, 4, Math.ceil((size * 0.875 - Math.max(2 * margin, side - 2 * margin - step)) / step));
  let columns = along(round ?? Math.hypot(long * Math.sin(turn), short * Math.cos(turn)), laid.step[0]);
  let rows = along(round ?? Math.hypot(long * Math.cos(turn), short * Math.sin(turn)), laid.step[1]);
  if (columns * rows < 2) columns = rows = 3;
  while (columns * rows > Math.max(2, most)) {
    if (columns > rows) columns -= 1;
    else rows -= 1;
  }
  return { around: id, columns, rows, less: {}, step: 0, laid };
}

/** The numbers of a grid's panels. */
export const numbers = ({ columns, rows }: Pick<Grid, "columns" | "rows">) =>
  Array.from({ length: columns * rows }, (_, i) => i + 1);

/** How long one panel gets, by the console's rule. */
export function partOf(less: Grid["less"][number] | undefined, each: number): number {
  if (less === "out" || less === "done") return 0;
  if (less === "half") return each / 2;
  return less === "stars" ? Math.max(LEAST_S, each / 4) : each;
}

/** `less` once the finished panels have a night to come: each gets what it was asked for. */
export function broughtBack({ less, finished = [], marks = {} }: Grid): Grid["less"] {
  const back = { ...less };
  for (const n of finished) {
    if (back[n] !== "done") continue;
    if (marks[n] != null) back[n] = marks[n];
    else delete back[n];
  }
  return back;
}

/** The part of a night's time that a panel gets: all of it, but for what its last night lacks of a whole one. */
export const partOfNight = ({ counted, nights = 1, before }: Grid, number: number) =>
  counted ? between(0, 1, nights - (before?.[number] ?? 0)) : 1;

/**
 * What is still to come of a panel that has this many seconds already, where the console goes on with it. `night`: the
 * part of a night's time it gets.
 */
export const restOf = (less: Grid["less"][number] | undefined, each: number, had = 0, night = 1) =>
  Math.max(0, partOf(less, each) * night - had);

/**
 * What a new list asks for such a panel. The console begins that from nothing, and can only be told that a panel gets
 * all of the time, half of it or a quarter: so it is the least of these that makes up the rest.
 */
export function lessFor(less: Grid["less"][number] | undefined, each: number, had = 0) {
  const rest = restOf(less, each, had);
  if (had === 0 || partOf(less, each) === 0) return less;
  return (["stars", "half"] as const).find((to) => partOf(to, each) >= rest) ?? less;
}

/**
 * The panels in the order the console takes them when they end together: with a typed step the west ones sink first, and
 * otherwise those with the fewest nights before this one go first, equal ones by number.
 */
export const inOrder = (grid: Grid) =>
  numbers(grid).sort(
    grid.step
      ? (a, b) => ((b - 1) % grid.columns) - ((a - 1) % grid.columns) || b - a
      : (a, b) => (grid.before?.[a] ?? 0) - (grid.before?.[b] ?? 0) || a - b,
  );

/** The seconds each panel that is photographed gets, in that order. */
export const parts = (grid: Grid, each: number, had: Had = {}) =>
  inOrder(grid)
    .map((i) => restOf(grid.less[i], each, had[i], partOfNight(grid, i)))
    .filter((s) => s > 0);

/** How many of its panels are photographed. */
export const panels = (grid: Grid) => numbers(grid).filter((i) => partOf(grid.less[i], LEAST_S) > 0).length;

/** How long they all take, with getting from each to the next. */
export const lasts = (grid: Grid, each: number, had?: Had) =>
  Math.max(0, parts(grid, each, had).reduce((sum, s) => sum + s + GOING_S, 0) - GOING_S);

/** How many of its panels get their time when all of them together have this long. */
export function fitting(grid: Grid, each: number, seconds: number, had: Had = {}): number {
  let left = seconds + GOING_S;
  let fit = 0;
  for (const i of inOrder(grid)) {
    const [rest, there] = [restOf(grid.less[i], each, had[i], partOfNight(grid, i)), left - GOING_S];
    // The console begins none that it cannot give five minutes, or all that it lacks. A later one can lack less.
    if (rest === 0 || there < Math.min(LEAST_S, rest)) continue;
    // It calls one done with less than that to go.
    if (rest - there < LEAST_S) fit += 1;
    left = there - rest;
  }
  return fit;
}

/** The least that each can be given: half of it still has to be worth beginning. */
export const leastEach = ({ less }: Pick<Grid, "less">) =>
  Object.values(less).includes("half") ? 2 * LEAST_S : LEAST_S;

/**
 * How long each panel can have when all of them together have this long. Giving one of them less does not change
 * what the others get: the whole is done sooner.
 */
export function eachIn(grid: Grid, seconds: number): number {
  const needed = numbers(grid).filter((i) => grid.less[i] !== "done").length;
  const most = (seconds + GOING_S) / needed - GOING_S;
  const whole = most < 1200 ? 60 : 300;
  return between(leastEach(grid), MOST_S, Math.floor(most / whole) * whole);
}

/** One step longer or shorter for each, in steps that grow with it. Undefined where there is no further to go. */
export function longer(grid: Grid, each: number, up: boolean): number | undefined {
  const at = up ? each : each - 1;
  const by = at < 1800 ? 300 : at < 3600 ? 600 : at < 7200 ? 900 : 1800;
  const next = up ? (Math.floor(each / by) + 1) * by : (Math.ceil(each / by) - 1) * by;
  return next > MOST_S || next < leastEach(grid) ? undefined : next;
}

/**
 * After a tap on a panel: from all of the time to half, to a quarter, to none, and round again. For one that is
 * finished none is no gap, and it is finished once more. Of one that has some of its time (`had`) what counts is what
 * would still be asked for.
 */
export function tapped(grid: Grid, number: number, each: number, had?: number): Grid {
  const { [number]: was, ...less } = grid.less;
  const gets = (to: typeof was) => partOf(lessFor(to, each, had), each);
  const none = grid.finished?.includes(number) ? "done" : "out";
  const alone = panels({ ...grid, less: { ...less, [number]: none } }) === 0;
  const round = [undefined, "half", "stars", none] as const;
  const from = partOf(was, each) === 0 ? 3 : round.findIndex((to) => to === was);
  // What would make no difference, or cannot be, is passed over.
  const next = [1, 2, 3]
    .map((i) => round[(from + i) % round.length])
    .find((to) => gets(to) !== gets(was) && !(to === "half" && each < 2 * LEAST_S) && !(to === none && alone));
  return { ...grid, less: next == null ? less : { ...less, [number]: next } };
}

/** How many of its panels are finished, and stay so. */
export const doneIn = ({ less }: Pick<Grid, "less">) => Object.values(less).filter((l) => l === "done").length;

/** The same with another number of panels. They all get the full time again: the numbers mean other places now. */
export const sized = ({ around, step, nights }: Grid, columns: number, rows: number): Grid => ({
  around,
  columns,
  rows,
  less: {},
  step,
  ...(nights != null && { nights }),
});

/**
 * A grid as the console takes it. On its own grid the console keeps count, so none is left out there for being
 * finished, and one that is new or has other columns or rows is for it to lay.
 */
export function asked({ columns, rows, less, step, laid, nights }: Grid): PlanMosaicRequest {
  const of = (...which: Grid["less"][number][]) =>
    numbers({ columns, rows }).filter((i) => less[i] != null && which.includes(less[i]));
  const [half, stars] = [of("half"), of("stars")];
  const out = step ? of("out", "done") : of("out");
  return {
    columns,
    rows,
    ...(step ? { step_arcmin: step } : laid?.fixed && { grid: { angle_deg: laid.angle, step_arcmin: laid.step } }),
    ...(nights != null && { nights }),
    ...(half.length > 0 && { half }),
    ...(stars.length > 0 && { stars_only: stars }),
    ...(out.length > 0 && { leave_out: out }),
  };
}

/** The grid of a mosaic the console has. `earlier`: the panels it leaves out because they are finished already. */
export function gridOf({
  name,
  request,
  step_arcmin,
  grid,
  window,
  earlier = [],
}: PlanMosaic & { earlier?: number[] | undefined }): Grid {
  const { columns, rows, half = [], stars_only = [], leave_out = [], nights = 1 } = request.mosaic!;
  const typed = request.mosaic!.step_arcmin ?? step_arcmin;
  const less = (which: Less, of: number[]) => of.map((i) => [i, which] as const);
  const finished = leave_out.filter((i) => earlier.includes(i));
  return {
    around: name,
    columns,
    rows,
    less: Object.fromEntries([
      ...less("half", half),
      ...less("stars", stars_only),
      ...leave_out.map((i) => [i, finished.includes(i) ? "done" : "out"] as const),
    ]),
    ...(finished.length > 0 && { finished }),
    step: typed ?? 0,
    ...(!typed &&
      grid && {
        laid: { angle: grid.angle_deg, step: grid.step_arcmin, fixed: grid.fixed, ...(window && { window }) },
      }),
    ...(nights > 1 && { nights }),
  };
}

/**
 * Whether a panel is finished. Its time goes by under cloud too, and then the console has done with it and there is
 * no picture: that one is still to be taken.
 */
export const finished = (item: Pick<PlanItem, "done" | "saved_runs">) => item.done && pictured(item);
/** There is a picture of it, of all of its time or of some. */
export const pictured = ({ saved_runs }: Pick<PlanItem, "saved_runs">) => (saved_runs?.length ?? 0) > 0;

/**
 * Whether an item has had its share, by the console's own rule, from its time, photos and nights. Its `done` mark
 * stays off while its run is under way, so for that one this is asked instead.
 */
export function hadItsShare(plan: PlanView, item: PlanItem): boolean {
  const { nights = 1 } = (item.panel && plan.mosaics?.[item.panel.mosaic]?.request.mosaic) || {};
  // Where the console counts in nights, the light of the nights before is in that count, also for a mosaic of one.
  // That count is rounded, so what is left of the night is asked too.
  if (nights > 1 || item.nights_had != null)
    return (item.nights_had ?? 0) >= nights && !((item.left_s ?? 0) > 0 || (item.left_subs ?? 0) > 0);
  const { duration_s: asked, subs, stacked_s, stacked_subs } = item;
  if (asked != null && asked - stacked_s < Math.min(LEAST_S, asked / 2)) return true;
  return subs != null && stacked_subs >= subs;
}

/** One panel of a mosaic the console has begun, and how far it has got. */
export interface Panel {
  number: number;
  state: "out" | "ahead" | "now" | "done";
  /** Seconds and photos it has so far. */
  seconds: number;
  photos: number;
  /** The seconds it gets on all of its nights, where there are more than one. */
  of?: number;
}

/** The items of a plan that are this mosaic's panels, by their places in it. */
export const itemsOf = (plan: PlanView, mosaic: number): number[] =>
  plan.items.flatMap((item, i) => (item.panel?.mosaic === mosaic ? [i] : []));

/** How far each panel of a mosaic has got. */
export function followed(plan: PlanView, mosaic: number): Panel[] {
  const grid = gridOf(plan.mosaics![mosaic]!);
  const mine = itemsOf(plan, mosaic);
  const on = plan.state === "ended" ? undefined : plan.current?.item;
  return numbers(grid).map((number) => {
    const i = mine.find((i) => plan.items[i]!.panel!.number === number);
    if (i == null) return { number, state: grid.less[number] === "done" ? "done" : "out", seconds: 0, photos: 0 };
    const item = plan.items[i]!;
    const state = i === on ? "now" : finished(item) ? "done" : "ahead";
    // What came to nothing is not there.
    const nothing = state === "ahead" && item.done;
    const { nights = 1 } = grid;
    return {
      number,
      state,
      seconds: nothing ? 0 : item.stacked_s,
      photos: nothing ? 0 : item.stacked_subs,
      ...(nights > 1 && item.duration_s != null && { of: item.duration_s * nights }),
    };
  });
}

/** How many panels a mosaic has, and how many of them are finished: the one that is on is not. */
export function tally(plan: PlanView, mosaic: number): { done: number; all: number } {
  const all = followed(plan, mosaic).filter((p) => p.state !== "out");
  return { done: all.filter((p) => p.state === "done").length, all: all.length };
}

/**
 * Which night a mosaic is in, and how many of its panels have not had that one (101 US10-S6). A panel that is finished,
 * or left out, lacks nothing.
 */
export function nightsOf(plan: PlanView, mosaic: number): { night: number; missing: number } {
  const all = itemsOf(plan, mosaic).map((i) => plan.items[i]!);
  // Where the console says nothing of nights, a finished panel has had its one.
  const had = (item: PlanItem) => item.nights_had ?? (finished(item) ? 1 : 0);
  // By the panel that has had the most. A hundredth is what the console rounds to.
  const night = Math.max(1, Math.ceil(Math.max(0, ...all.map(had)) - 0.001));
  return { night, missing: all.filter((item) => !finished(item) && had(item) < night - 0.001).length };
}

/** What one of its mosaic's panels is called, by its number in the grid and the grid's places: "panel 6 of 9". */
export function placeOf(plan: PlanView, item: PlanItem): string {
  const { columns, rows } = plan.mosaics![item.panel!.mosaic]!.request.mosaic!;
  return `panel ${item.panel!.number} of ${columns * rows}`;
}
