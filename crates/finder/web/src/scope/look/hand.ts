// The fingers on a photo, one to move it and two to make it larger, from where each of them came down. Two in the window
// open it and go on with it up close, so they are followed here, whatever is drawn or taken away in the meantime.

export type Pair = [number, number];
/** What lay in one place of the screen goes to another, and grows so many times. */
export type Pull = (was: Pair, now: Pair, by?: number) => void;

/** Somebody has made the whole page larger. Its buttons may lie beyond the edge of the screen then. */
export const larger = () => (window.visualViewport?.scale ?? 1) > 1.01;

export const place = ({ clientX, clientY }: { clientX: number; clientY: number }): Pair => [clientX, clientY];
export const apart = (a: Pair, b: Pair) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Those that are down, in the order they came. `turn`: in which order they began to move, 0 for those that only lie there. */
const fingers = new Map<number, { at: Pair; turn: number }>();
let turns = 0;
let pull: Pull | undefined;

/** Whoever has the photo up close is told of every move, until they say that it is enough. */
export function onPull(then: Pull) {
  pull = then;
  return () => void (pull = undefined);
}

/** One has come down on the photo. On a page that has been made larger it is for the page. */
export function came(e: { pointerId: number; clientX: number; clientY: number }) {
  if (!larger()) fingers.set(e.pointerId, { at: place(e), turn: 0 });
}

/** The thumb that holds a phone trembles by so much, and so does a palm. */
const STILL_PX = 6;

function moved(e: PointerEvent) {
  // Where the button of a mouse or a pen has opened a menu, nobody else is told of its release.
  if (["mouse", "pen"].includes(e.pointerType) && e.buttons === 0) fingers.delete(e.pointerId);
  const finger = fingers.get(e.pointerId);
  if (finger == null) return;
  const others = [...fingers.values()].filter((one) => one !== finger);
  const [was, now] = [finger.at, place(e)];
  if (finger.turn === 0) {
    if (others.length > 0 && apart(was, now) < STILL_PX) return;
    finger.turn = ++turns;
  }
  finger.at = now;
  if (others.length === 0) return pull?.(was, now);
  // The first two that move count, and until a second one does, the one that came last.
  const [first, second] = others.filter(({ turn }) => turn > 0).sort((a, b) => a.turn - b.turn);
  if (second != null && second.turn < finger.turn) return;
  const other = (first ?? others.at(-1)!).at;
  const middle = (p: Pair): Pair => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
  if (apart(was, other) > 8) pull?.(middle(was), middle(now), apart(now, other) / apart(was, other));
}

// Heard of here once and for all. A listener that comes and goes with what is drawn misses a finger that is lifted just
// then, and that one would count for as long as the photo is open.
// With the first finger of a hand there are no others. One that still counts has gone without a word.
addEventListener("pointerdown", (e) => e.isPrimary && fingers.clear(), true);
addEventListener("pointermove", moved);
for (const end of ["pointerup", "pointercancel"] as const)
  addEventListener(end, (e) => void fingers.delete(e.pointerId));
