// What to say of a telescope that somebody has pushed by hand, or that has let go of what it was on. At the eyepiece
// and at the camera it is the same telescope, so both say it in these words. The buttons are each screen's own.
import type { SessionTrack } from "./api";
import type { Facts } from "./guide";
import { separation } from "./sky/astro";
import { apart, capital } from "./words";

export interface Said {
  title: string;
  line?: string;
}

/** What a thing is called here: its short name, or "" for a bare patch of sky that it was told to hold. */
type Name = string;

/** Taking hold it gives a little, the more the lower it points. That lasts no longer than so many seconds. */
const GIVES_S = 10;
/** It has just been told here to hold a place, and that is all that has moved it. */
const giving = (push: NonNullable<SessionTrack["push"]>, { now, heldHere: at }: { now: number; heldHere?: number }) =>
  at != null && (push.state === "moving" ? now : push.at) - at < GIVES_S;

/** A push while it holds something: it gives way, and once it is let go it holds the new place. */
export function pushed(push: SessionTrack["push"], name: Name, f: { now: number; heldHere?: number }): Said | null {
  if (push == null || giving(push, f)) return null;
  if (push.state === "moving") return { title: "Moved by hand", line: "It will hold wherever you let go." };
  return { title: "Holding where you left it", ...(name !== "" && { line: `You moved it off ${name}.` }) };
}

/** How far it points from what it was told to follow, in arcseconds. Null while it follows nothing. */
function offIt(f: Pick<Facts, "session">): number | null {
  const { track, pointing: p } = f.session ?? {};
  const on = track?.wanted ? track.target : null;
  return on != null && p != null ? 3600 * separation(p.ra_deg, p.dec_deg, on.ra_deg, on.dec_deg) : null;
}

/** How far beside the middle is as good as in it, in arcseconds: a photograph starts closer than that by itself. */
export const IN_IT = 120;
export const inTheMiddle = (f: Pick<Facts, "session">) => (offIt(f) ?? 0) < IN_IT;

/** Farther off than this, in arcseconds, it has not strayed by itself. */
const MOVED = 900;

/**
 * Pushed while the console measures the mount's slack, which it does once for each axis, as that first turns back. It minds
 * no push then, and takes its time to bring the telescope back, some ten arcseconds in a second. Sent aside with the arrows
 * it is where it should be, and the console's own count says so.
 */
export function movedOff(name: Name, f: Pick<Facts, "session">): Said | null {
  const { track } = f.session ?? {};
  const off = offIt(f);
  if (name === "" || off == null || track?.state !== "tracking" || track.push != null) return null;
  return Math.min(off, track.readout?.distance_arcsec ?? 0) > MOVED
    ? { title: `Moved off ${name}`, line: `It's ${apart(off)} away.` }
    : null;
}

/** Straight up, the mount would have to spin round to follow. */
export const overhead = (name: Name): Said => ({
  title: `${capital(name || "this spot")} is passing overhead`,
  line: "This mount can't follow straight up. It picks up again by itself.",
});

/** What is this far off, in degrees, has left the view of any eyepiece, and the camera's picture. */
const GONE = 0.6;

const LET_GO: Record<string, string> = {
  too_low: "It has sunk too low to follow.",
  sun_up: "The Sun is up.",
  link_lost: "The mount stopped answering. Check its cable, then go again.",
  mount_error: "The mount stopped answering. Check its cable, then go again.",
};

/**
 * It follows this no more. `track` is what the console says of its ending, and `off` how far it has drifted from there
 * since, in degrees, where somebody knows.
 */
export function letGo(name: Name, track: Pick<SessionTrack, "ended_reason"> | undefined, off?: number): Said {
  const reason = track?.ended_reason ?? "stopped";
  const why =
    reason === "stopped"
      ? off != null && off > GONE
        ? "Following is off, and it has drifted out of view."
        : "Following is off. It will drift out of view in a minute or two."
      : /power-cycled/.test(reason)
        ? "The mount lost power and came back."
        : (LET_GO[reason] ?? "It lost its hold. Check the mount for a snag or a slipping clutch.");
  return { title: name !== "" ? `Not following ${name}` : "Not holding this spot", line: why };
}
