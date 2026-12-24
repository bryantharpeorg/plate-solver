// Lining up the finder camera by its own screws with the camera that takes the photographs: where that looks in the
// finder's picture, whether the two meet, and what to say of it. For this the console takes one short photo after
// another and finds each of them among the stars. It has the camera for as long as it runs, and it never ends by
// itself. Pure, like the guide.
import type { ImagingAlign, ImagingAlignCentre } from "../api";
import type { Deed, Facts, View } from "./guide";
import { degrees } from "./words";

/** It runs, whoever began it: on this phone, on another one or in the chat. */
export const liningUp = (f: Facts): ImagingAlign | null => {
  const align = f.imaging?.align;
  return align?.state === "running" ? align : null;
};

// ---------------------------------------------------------------- where the camera looks

/** Where the camera looked in the finder's picture, in the last of those photos that matched the stars. */
export interface Lined {
  /** When the lining up began that it is from. */
  since: number;
  at: number;
  centre: ImagingAlignCentre;
}

/** A hand on a screw shakes the telescope, and a shaken photo matches nothing. Until the next good one the last stands. */
export function lined(was: Lined | null | undefined, align: ImagingAlign | undefined): Lined | null {
  if (align == null) return null;
  const { since, last } = align;
  if (last?.centre != null) return { since, at: last.at, centre: last.centre };
  return was ?? null;
}

/** But no longer than this, in seconds: after that it could be anywhere. */
const STANDS_S = 10;

/** Where it was the last time the screws were turned says nothing about this time. */
const looksAt = (f: Facts): Lined | null =>
  f.lined != null && f.lined.since === liningUp(f)?.since && f.now - f.lined.at < STANDS_S ? f.lined : null;

/** A place in the finder camera's picture, in its own pixels. */
type Pixel = [x: number, y: number];

/** The camera's picture where it lies in the finder's. */
export interface Inside {
  at: Pixel;
  /** Its four corners, or null as long as nobody knows how large it is there, or how it is turned. */
  corners: Pixel[] | null;
  /** How far it reaches from its middle whichever way it is turned, or null as long as its size is not known. */
  reach: number | null;
  /** The newest photo matched nothing, and this is from the one before. */
  old: boolean;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/**
 * A place in the camera's picture, so far to the right of its middle and so far up, from there in the finder's. Up in
 * the one is turned to the left of up in the other by so many degrees.
 */
function onto(turn: number, right: number, up: number): Pixel {
  const [sin, cos] = [Math.sin(rad(turn)), Math.cos(rad(turn))];
  return [right * cos - up * sin, -right * sin - up * cos];
}

/**
 * How large the camera's picture is in the finder's: how many of the finder's pixels make a degree, and half its width
 * and height in them. `turn`: see above, or null as long as the console has not measured that.
 */
function sized(f: Facts, { centre }: Lined): { scale: number; half: Pixel; turn: number | null } | null {
  const { x, y, finder_width: w, finder_height: h, separation_deg: deg } = centre;
  const { field, angle_deg: turn = null } = f.imaging?.relation ?? {};
  // How far apart the two middles are is known in both, and with that how large a degree is. Of one spot it is not.
  const scale = Math.hypot(x - w / 2, y - h / 2) / deg;
  if (field == null || !(scale > 0 && scale < Infinity)) return null;
  return { scale, turn, half: [(field.width_arcsec / 7200) * scale, (field.height_arcsec / 7200) * scale] };
}

export function cameraIn(f: Facts): Inside | null {
  const place = looksAt(f);
  if (place == null) return null;
  const { x, y } = place.centre;
  const { half, turn } = sized(f, place) ?? {};
  const corner = (right: number, up: number): Pixel => {
    const [dx, dy] = onto(turn!, right * half![0], up * half![1]);
    return [x + dx, y + dy];
  };
  return {
    at: [x, y],
    corners: half != null && turn != null ? [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)] : null,
    reach: half != null ? Math.min(...half) : null,
    old: liningUp(f)?.last?.centre == null,
  };
}

/**
 * How far the finder's middle still is from the camera's picture, in degrees. Once it is in there the two meet, and it
 * is 0. The console is content sooner, as soon as the camera looks within a quarter of the finder's picture from its
 * middle. In a wide finder that is several degrees, and nobody who has the two in sight would say that they meet.
 */
export function toGo(f: Facts): number | null {
  const place = looksAt(f);
  if (place == null) return null;
  const { x, y, finder_width: w, finder_height: h, separation_deg, middle } = place.centre;
  const size = sized(f, place);
  if (size == null) return middle ? 0 : separation_deg;
  const { scale, half, turn } = size;
  const [dx, dy] = [w / 2 - x, h / 2 - y];
  if (turn == null) return Math.max(0, Math.hypot(dx, dy) - Math.min(...half)) / scale;
  // It is a turn and a mirror in one, so done twice it leads back.
  const [right, up] = onto(turn, dx, dy);
  return Math.hypot(Math.max(0, Math.abs(right) - half[0]), Math.max(0, Math.abs(up) - half[1])) / scale;
}

/** As long as there is any way to go, it is no 0.0°. */
const said = (deg: number) => degrees(Math.max(0.1, deg));

// ---------------------------------------------------------------- the words

/** So many photos in a row that match nothing are more than a hand on a screw. */
const IN_A_ROW = 3;

/** What there is to say of it. `over`: it has ended, and not by this phone's Done. */
export function lineWords(f: Facts): { title: string; line?: string; over?: boolean } {
  if (!f.online) return { title: "Can't reach the telescope", line: "Trying again." };
  const align = liningUp(f);
  if (align == null) return { ...ended(f.imaging?.align), over: true };
  const left = toGo(f);
  if (left === 0) return { title: "They meet" };
  if (left != null) return { title: `${said(left)} apart`, line: "Turn its screws until the two meet." };
  const { outcome, unsolved = 0 } = align.last ?? {};
  if (outcome === "no_live_solve")
    return { title: "The finder can't match the stars", line: "Is a cloud in front of it, or a hand?" };
  if (outcome === "not_solved" && unsolved >= IN_A_ROW)
    return { title: "The camera's photos match nothing", line: "Is its cap off, and is it in focus?" };
  return { title: "Finding where the camera looks" };
}

const FOLLOWS = /^Track is on/i;

function ended(align: ImagingAlign | undefined): { title: string; line?: string } {
  const title = "It has stopped";
  // The telescope's computer has been started again since, and knows nothing of it.
  if (align?.ended == null) return { title };
  if (align.ended === "stopped") return { title, line: "Somebody ended it on another phone or in the chat." };
  return FOLLOWS.test(align.error ?? "")
    ? { title, line: "The telescope is following something. It has to stand still for this." }
    : { title, line: "No more photos came from the camera. Check its cable." };
}

/** Wherever the camera is wanted while the finder is being lined up with it: who has it, and the way to get it back. */
export function aligning(f: Facts): View | null {
  if (liningUp(f) == null) return null;
  const left = toGo(f);
  return {
    title: "The camera is busy",
    line: `The finder is being lined up${left != null && left > 0 ? `, ${said(left)} to go` : ""}.`,
    tone: "plain",
    more: [{ deed: "finderline.stop", label: "Stop that" }],
  };
}

/** What can't be done without the camera. Darks and flats have a page of their own, which asks by itself. */
const WANTS = new Set<Deed>([
  "focus.start",
  "run.start",
  "run.longer",
  "plan.on",
  "frame.spot",
  "frame.look",
  "frame.longer",
]);

/** That in place of a screen whose button would ask for the camera. */
export const instead = (f: Facts, view: View): View =>
  view.main != null && WANTS.has(view.main.deed) ? (aligning(f) ?? view) : view;

/** Why the console won't begin it, for somebody who has never read its words. What is not here it says of any order. */
const REFUSED: [reason: RegExp, plain: string][] = [
  [FOLLOWS, "The telescope is following something. It has to stand still for this"],
  [/field height is unknown/i, "The camera has to match the stars once before this. Photograph something first"],
  [/no live solve/i, "The finder can't match the stars just now, and this can't be done without"],
  [/no imaging solver/i, "The telescope's computer has nothing to match photos with"],
  [/camera is held by/i, "The camera is busy with something else. Try again once that has ended"],
  [/not connected|no imaging|camera is not answering/i, "The camera doesn't answer. Check its power and its cable"],
];
export const whyNot = (reason: string): string | null => REFUSED.find(([is]) => is.test(reason))?.[1] ?? null;
