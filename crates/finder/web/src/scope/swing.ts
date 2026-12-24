// Which way round the telescope turns. The mount keeps count of how its cable is wound, and goes the long way round where
// the short one would wind it too far. The console doesn't say so, but it shows as soon as it turns. Pure.
import { moving, tube, type Facts } from "./guide";

/** The move under way, as far as this phone has seen it turn. All in degrees, and to the right if positive. */
export interface Swing {
  /** Where it goes. */
  to: number;
  /** The shorter way there from where it was first seen. */
  short: number;
  /** Where it was last seen, and how far it had turned by then. */
  at: number;
  turned: number;
}

export const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;
/** The longer way there. */
const round = (short: number) => short - 360 * (Math.sign(short) || 1);

/** It always comes to rest from the same side, and goes a little past for that. */
const PAST = 3;

/** The console has answered once more. */
export function swung(before: Swing | null | undefined, f: Facts): Swing | null {
  const [to, at] = [f.session?.goto?.destination?.az_deg, tube(f)?.az];
  if (to == null || at == null || !moving(f)) return null;
  if (before == null || Math.abs(turn(before.to, to)) > 1.5) return { to, short: turn(at, to), at, turned: 0 };
  return { ...before, at, turned: before.turned + turn(before.at, at) };
}

/** It goes the long way: it has turned away from the short one. */
export const goesRound = (swing: Swing | null | undefined): boolean =>
  swing != null && Math.abs(swing.turned) > PAST && Math.sign(swing.turned) !== Math.sign(swing.short);

/** So much is left of the way that it goes. `short`: the shorter way there from where it is now. */
export function leftOf(swing: Swing | null | undefined, short: number): number {
  if (swing == null || !goesRound(swing)) return short;
  const left = round(swing.short) - swing.turned;
  return Math.abs(short - left) < 180 ? short : round(short);
}
