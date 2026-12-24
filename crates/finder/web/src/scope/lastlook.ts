// The last look over the whole field. Whoever lets go of the focuser while a star is being followed waits for it: the
// console takes a photo of everything, then about five of the part where the stars are at their best, and compares
// later nights with those. Until that is done it takes no other order for the camera.
import type { ImagingFocusAid } from "../api";
import type { Facts, View } from "./guide";
import { join, span } from "./words";

/** How many photos it takes, mostly. */
const PHOTOS = 6;
/** What reading them out of the camera may take, on top of their own length. */
const READ_S = 4;

/** Somebody has let go of the focuser. From a star, that is when the last look begins. */
export interface Look {
  /** The focusing that ends with it, by when that began. */
  of: number;
  /** When that was, by the console's clock. */
  from: number;
  /** It was on this phone, and what was pressed there waits for it. */
  here?: true;
  /** A night's list goes on after it. */
  on?: true | undefined;
}

const alive = (f: Facts): ImagingFocusAid | null => {
  const aid = f.imaging?.focus?.aid;
  return aid != null && aid.state !== "ended" ? aid : null;
};

/** The console is at it. */
export const overField = (f: Facts) => alive(f)?.field === true;

/** What is known of it after one more answer of the console's. */
export function looking(f: Facts): Look | null {
  const aid = alive(f);
  if (aid == null) return null;
  if (f.look?.of === aid.since) return f.look;
  return aid.field ? { of: aid.since, from: f.now } : null;
}

/** The last look, if it is on or about to begin. A focusing that has no star yet ends without one. */
export function lastLook(f: Facts): Look | null {
  const aid = alive(f);
  if (aid == null || !(aid.field || (f.look?.of === aid.since && aid.stage === "fine"))) return null;
  return f.look ?? { of: aid.since, from: f.now };
}

/** It counts down in steps of five seconds: how long it takes is a guess, and nobody's hand is waiting for it. */
export function lastLookView({ from, on }: Look, exposure_ms: number, now: number): View {
  const left = (PHOTOS * exposure_ms) / 1000 - (now - from);
  return {
    title: "One last look over the whole field",
    line: join(
      left > -READ_S ? `About ${span(Math.max(5, Math.ceil(left / 5) * 5))}.` : "It takes a few more photos.",
      on && "Then the night goes on.",
    ),
    tone: "busy",
    more: [],
  };
}
