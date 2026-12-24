// A tap on a button while another finger rests on the screen, or slides over it. A browser makes no click of that, and
// whoever holds a phone in one hand has a thumb there. Stop has to work all the same, and so has every other button.
import { apart, place, type Pair } from "./hand";

/** What can be pressed. */
export const BUTTONS = "button, a";
export const buttonAt = (on: EventTarget | null) => (on as Element | null)?.closest?.<HTMLElement>(BUTTONS) ?? null;

/** What each finger has come down on, where and when. */
const fingers = new Map<number, { on: HTMLElement | null; at: Pair; since: number }>();
/** There has been more than one since the glass was last free. */
let several = false;
/** A tap is that short and that still. */
const [TAP_MS, TAP_PX] = [500, 15];

// Touches, not pointers: of those a browser tells nothing any more once it takes one finger of the hand for a scroll.
addEventListener(
  "touchstart",
  (e) => {
    several = e.touches.length > 1;
    for (const touch of e.changedTouches)
      fingers.set(touch.identifier, { on: buttonAt(touch.target), at: place(touch), since: performance.now() });
  },
  { capture: true, passive: true },
);
addEventListener("touchend", (e) => {
  if (!several || e.defaultPrevented) return;
  for (const touch of e.changedTouches) {
    const { on = null, at = [0, 0], since = 0 } = fingers.get(touch.identifier) ?? {};
    if (on == null || apart(at, place(touch)) > TAP_PX) continue;
    // A thumb that has rested on a button means nothing by it. Stop is meant however long it was held.
    const stop = /^Stop the telescope/.test(on.getAttribute("aria-label") ?? on.textContent);
    if (!stop && performance.now() - since > TAP_MS) continue;
    // It is seen to. Nobody else has to make a click of it.
    if (e.cancelable) e.preventDefault();
    on.click();
  }
});
