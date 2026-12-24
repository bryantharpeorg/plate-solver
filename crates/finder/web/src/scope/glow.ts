// A very bright nebula and the focus. Its glow makes the stars on it look wider than they are, so nobody finds the
// sharpest point there. One degree north of it the sky is dark and there are stars enough. The page goes there for the
// focus, and then back to the target as it was framed.
import type { ObservingSession } from "../api";
import { glows } from "./sky/sights";

/** How the console takes that place, and what it calls it from then on. */
const [ASKED, CALLED] = [" 1d N", " 60' N"];
export const northOf = (name: string) => name + ASKED;

/** The target that the telescope has gone beside: M42. Null for every other place, and for a target itself. */
export function besideWhich(place: { id: string } | null | undefined): string | null {
  const name = place?.id.endsWith(CALLED) ? place.id.slice(0, -CALLED.length) : "";
  return glows(name) ? name : null;
}

/**
 * Whether the telescope is at the place it was sent to, and follows it. It never gets there once somebody has stopped
 * it, or sent it elsewhere.
 */
export function reached(session: ObservingSession | null, place: string): "soon" | "now" | "never" {
  const { target, goto: move, track } = session ?? {};
  if (target?.id !== place || track?.wanted !== true) return "never";
  // Until it has set out, what the console says is of the move before.
  if (move?.target_id !== place) return "soon";
  if (move.state === "failed" || move.state === "halted") return "never";
  return move.state === "done" && track.state !== "armed" ? "now" : "soon";
}
