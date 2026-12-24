// A double tap. Nobody can have seen yet what has come up under the finger since the first half of it. Where that is Stop,
// the second half would undo what the first one has asked for.

/** This soon after another press, in milliseconds, and this close to it, in pixels, one is the second half of it. */
const [SOON_MS, CLOSE] = [350, 40];

type Press = Pick<MouseEvent, "clientX" | "clientY" | "timeStamp">;
/** The last press on anything but Stop. Whoever hammers on that means it. */
let last: Press | null = null;

export function notePresses(): () => void {
  const note = (e: MouseEvent) => {
    if ((e.target as Element).closest(".stop, .halt") == null) last = e;
  };
  document.addEventListener("click", note, true);
  return () => document.removeEventListener("click", note, true);
}

export const second = (e: Press) =>
  last != null &&
  e.timeStamp - last.timeStamp < SOON_MS &&
  Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < CLOSE;
