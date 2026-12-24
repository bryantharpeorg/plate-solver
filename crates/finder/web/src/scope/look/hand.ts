// The fingers on a photo, one to move it and two to make it larger, from where each of them came down. Two in the window
// open it and go on with it up close, so they are followed here, whatever is drawn or taken away in the meantime.

export type Pair = [number, number];
/** What lay in one place of the screen goes to another, and grows so many times. */
export type Pull = (was: Pair, now: Pair, by?: number) => void;

/** Somebody has made the whole page larger. Its buttons may lie beyond the edge of the screen then. */
export const larger = () => (window.visualViewport?.scale ?? 1) > 1.01;

/** Those that are down, in the order they came. A mouse is one of them while its button is held. */
const fingers = new Map<number, Pair>();
let pull: Pull | undefined;

/** Whoever has the photo up close is told of every move, until they say that it is enough. */
export function onPull(then: Pull) {
  pull = then;
  return () => void (pull = undefined);
}

const place = ({ clientX, clientY }: { clientX: number; clientY: number }): Pair => [clientX, clientY];

/** One has come down on the photo. On a page that has been made larger it is for the page. */
export function came(e: { pointerId: number; clientX: number; clientY: number }) {
  if (!larger()) fingers.set(e.pointerId, place(e));
}

function moved(e: PointerEvent) {
  // Where a mouse's button has opened a menu, nobody else is told of its release.
  if (e.pointerType === "mouse" && e.buttons === 0) fingers.delete(e.pointerId);
  const was = fingers.get(e.pointerId);
  if (was == null) return;
  const now = place(e);
  fingers.set(e.pointerId, now);
  const [first, second] = fingers.keys();
  if (second == null) return pull?.(was, now);
  // A third one only lies there.
  if (e.pointerId !== first && e.pointerId !== second) return;
  const other = fingers.get(e.pointerId === first ? second : first!)!;
  const middle = (p: Pair): Pair => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
  const apart = (p: Pair) => Math.hypot(p[0] - other[0], p[1] - other[1]);
  if (apart(was) > 8) pull?.(middle(was), middle(now), apart(now) / apart(was));
}

// Heard of here once and for all. A listener that comes and goes with what is drawn misses a finger that is lifted just
// then, and that one would count for as long as the photo is open.
// With the first finger of a hand there are no others. One that still counts has gone without a word.
addEventListener("pointerdown", (e) => e.isPrimary && fingers.clear(), true);
addEventListener("pointermove", moved);
for (const end of ["pointerup", "pointercancel"] as const)
  addEventListener(end, (e) => void fingers.delete(e.pointerId));
