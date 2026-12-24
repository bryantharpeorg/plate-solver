// What to say of a telescope that somebody has pushed by hand, or that has let go of what it was on. At the eyepiece
// and at the camera it is the same telescope, so both say it in these words. The buttons are each screen's own.
import type { SessionTrack } from "../api";
import { capital } from "./words";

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
