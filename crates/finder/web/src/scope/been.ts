// What the telescope has been on tonight, as far as this phone has seen. By eye one looks at one thing after another, so
// the next target is one that it has not been on yet. Pure.
import { held, knownAs, NIGHT_S, pushOnly, type Facts } from "./guide";

/** When it was last on it, by what this page's own list has it under. */
export type Been = Readonly<Record<string, number>>;

/** So often it is worth keeping that it is still there, in seconds. */
const AGAIN_S = 600;

/** What the telescope is on or on its way to, by its motors or by hand. */
function at(f: Facts): string | null {
  const { track, target } = f.session ?? {};
  const on = pushOnly(f) ? (f.toward?.id === target?.id ? target : null) : track?.wanted ? held(f) : null;
  return on == null || on.id === "here" ? null : knownAs(f, on);
}

/** The console has answered once more. The same as before where nothing about it is new. */
export function beenOn(before: Been, f: Facts): Been {
  const on = at(f);
  if (on == null || Math.abs(f.now - (before[on] ?? 0)) < AGAIN_S) return before;
  const tonight = Object.entries(before).filter(([, when]) => Math.abs(f.now - when) < NIGHT_S);
  return { ...Object.fromEntries(tonight), [on]: f.now };
}

/** It was on that already, some time tonight. */
export const seenTonight = (been: Been, id: string, now: number) => Math.abs(now - (been[id] ?? 0)) < NIGHT_S;
