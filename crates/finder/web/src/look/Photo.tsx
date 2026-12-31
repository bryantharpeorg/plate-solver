// A picture that is replaced as better ones arrive. The one on screen stays until the next
// has fully come over the Wi-Fi, so it never blinks, and on a slow link the ones in between
// are skipped instead of queued.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getUi, setUi } from "../ui";
import type { Box, Height } from "./edge";

interface Held {
  src: string;
  img: HTMLImageElement;
  /** What goes on the page: the picture itself, or a clearer copy of it. */
  show: HTMLElement;
  w: number;
  h: number;
}

/** A picture can be announced a moment before it can be had, or be lost on the way: how long to wait each time. */
const AGAIN_MS = [500, 1000, 2000, 4000, 8000];
/** One that has not come by then is not coming, and there are newer ones to be had. */
const GIVE_UP_MS = 10_000;

/** Makes a clearer copy of a picture. It has to be the same function every time. */
type Clear = (img: HTMLImageElement) => HTMLElement;

function useHeld(src: string | null, clear: Clear | undefined): Held | null {
  const [held, setHeld] = useState<Held | null>(null);
  const load = useRef({ want: null as string | null, had: null as string | null, busy: false, gone: false, misses: 0 });
  useEffect(() => {
    const l = load.current;
    l.want = src;
    l.misses = 0;
    const pump = () => {
      const next = l.want;
      if (next == null || next === l.had || l.busy || l.gone) return;
      l.busy = true;
      const img = new Image();
      let over = false;
      const done = (ok: boolean) => {
        if (over) return;
        over = true;
        clearTimeout(late);
        l.busy = false;
        if (l.gone) return;
        const wait = ok || l.want !== next ? undefined : AGAIN_MS[l.misses];
        if (wait != null) {
          l.misses += 1;
          setTimeout(pump, wait);
          return;
        }
        l.had = next;
        if (ok)
          setHeld({
            src: next,
            img,
            show: clear?.(img) ?? img,
            w: img.naturalWidth || 1,
            h: img.naturalHeight || 1,
          });
        pump();
      };
      const late = setTimeout(() => done(false), GIVE_UP_MS);
      img.onload = () =>
        void (img.decode?.() ?? Promise.resolve()).then(
          () => done(true),
          () => done(true),
        );
      img.onerror = () => done(false);
      img.src = next;
    };
    pump();
  }, [src, clear]);
  useEffect(() => {
    const l = load.current;
    l.gone = false;
    return () => void (l.gone = true);
  }, []);
  return held;
}

/** Where to put a picture of w x h pixels: its top left corner in the window, and its scale. */
export type Place = (w: number, h: number, src: string, img: HTMLImageElement) => At;
export interface At {
  x: number;
  y: number;
  s: number;
  /** Degrees to the right that it is turned about that corner. A quarter turn puts the corner at its top right. */
  turn?: number;
}

export const transform = ({ x, y, s, turn = 0 }: At) =>
  `translate(${x}px, ${y}px)${turn !== 0 ? ` rotate(${turn}deg)` : ""} scale(${s})`;

/**
 * The button that turns a photo round, for whoever sees it standing on its head. It belongs only to a photo that lies on
 * its side, and the choice is one for all of them. `foot`: how far above the bottom of the window it stands, where it
 * lies on the picture. Without it, it is one of a row of small buttons.
 */
export function Round({ foot }: { foot?: number }) {
  return (
    <button
      className={foot != null ? "round" : "quiet"}
      style={foot != null ? { bottom: foot } : undefined}
      onClick={() => setUi({ upright: !getUi().upright })}
    >
      Turn the picture round
    </button>
  );
}

/** Where that button stands on a picture, so that the edge below does not cover any of it. */
export const footOf = (box: Box, edge: Height) =>
  Math.max(...[0, 100, 200].map((x) => edge(box.m + x, box))) + (box.wide ? 22 : 14);

/** The same way across the window, turned to the right by so many degrees. */
function turned(x: number, y: number, deg: number): [number, number] {
  const [sin, cos] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  return [x * cos - y * sin, x * sin + y * cos];
}

/** Where a point of the picture lies in the window. */
export function onto({ x, y, s, turn = 0 }: At, px: number, py: number): [number, number] {
  const [dx, dy] = turned(px * s, py * s, turn);
  return [x + dx, y + dy];
}

/** And which point of the picture lies there. */
export function under({ x, y, s, turn = 0 }: At, wx: number, wy: number): [number, number] {
  const [dx, dy] = turned(wx - x, wy - y, -turn);
  return [dx / s, dy / s];
}

/** A picture so large and so far turned, with one point of it at a place in the window. */
export function pinned([px, py]: [number, number], [wx, wy]: [number, number], s: number, turn: number): At {
  const [dx, dy] = turned(px * s, py * s, turn);
  return { x: wx - dx, y: wy - dy, s, turn };
}

export function Photo({
  src,
  alt,
  place,
  smooth,
  clear,
  onSize,
  round,
}: {
  src: string | null;
  alt: string;
  place: Place;
  smooth?: boolean;
  /** For the finder camera's own picture, whose stars need lifting to show. */
  clear?: Clear;
  onSize?: (w: number, h: number, img: HTMLImageElement, src: string) => void;
  /** It has the button that turns it round while it lies on its side, so far above the bottom of the window. */
  round?: number | undefined;
}) {
  const held = useHeld(src, clear);
  const plane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (held == null) return;
    plane.current?.replaceChildren(held.show);
    // A step closer begins where this picture belongs, not where the one before it was.
    plane.current?.getBoundingClientRect();
    onSize?.(held.w, held.h, held.img, held.src);
    // Only a new picture is news; the callback is the caller's own and changes every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held]);
  const at = held && place(held.w, held.h, held.src, held.img);
  // A step closer is worth seeing. A new picture of the same size just takes the old one's place.
  const zoom = useRef({ s: 0, until: 0 });
  if (at != null && Math.abs(at.s / zoom.current.s - 1) > 0.02)
    zoom.current = { s: at.s, until: zoom.current.s > 0 ? performance.now() + 450 : 0 };
  return (
    <>
      <div
        ref={plane}
        className="photo"
        role="img"
        aria-label={alt}
        data-smooth={(smooth && zoom.current.until > performance.now()) || undefined}
        data-star={(smooth && clear == null) || undefined}
        style={at && held ? { width: held.w, height: held.h, transform: transform(at) } : { opacity: 0 }}
      />
      {round != null && at?.turn ? <Round foot={round} /> : null}
    </>
  );
}

/** A wide photo in a tall window, or the other way round. The sky has no right way up, so it may be turned. */
export const across = (box: { w: number; h: number }, w: number, h: number) =>
  Math.max(box.w / h, box.h / w) < 0.85 * Math.max(box.w / w, box.h / h);

/**
 * All of the picture and nothing cut off, in the middle of the window. One that can be shown a good deal larger on its
 * side is turned, as it is on a phone: a quarter to the right, or with `over` a quarter to the left.
 */
export function whole(box: { w: number; h: number }, over = false): (w: number, h: number) => At {
  return (w, h) => {
    const [up, side] = [Math.min(box.w / w, box.h / h), Math.min(box.w / h, box.h / w)];
    if (side > 1.1 * up)
      return over
        ? { x: (box.w - h * side) / 2, y: (box.h + w * side) / 2, s: side, turn: 270 }
        : { x: (box.w + h * side) / 2, y: (box.h - w * side) / 2, s: side, turn: 90 };
    return { x: (box.w - w * up) / 2, y: (box.h - h * up) / 2, s: up };
  };
}

/**
 * Fill the window, keeping one point of the picture where it can be seen: clear of the steps
 * above and of the sheet's edge below. The point and its place are shares from 0 to 1. A photo
 * that shows more of itself lying on its side is turned; then its middle is what is kept, and `over` turns it the other
 * way, over the same part of the window.
 * A picture that has a right way up is turned by `angle` to stand so, and is larger for it:
 * the window's corners reach further into it.
 */
export function cover(
  box: { w: number; h: number; wide: boolean },
  {
    point = [0.5, 0.5],
    at = [0.5, 0.5],
    floor = 0,
    zoom = 1,
    turn = false,
    over = false,
    angle = 0,
  }: {
    point?: [number, number];
    at?: [number, number];
    floor?: number;
    zoom?: number;
    turn?: boolean;
    over?: boolean;
    angle?: number;
  },
): (w: number, h: number) => At {
  return (w, h) => {
    if (turn && across(box, w, h)) {
      const { x, y, s } = cover(box, { floor, zoom })(h, w);
      return over ? { x, y: y + w * s, s, turn: 270 } : { x: x + h * s, y, s, turn: 90 };
    }
    // How much of the picture the window takes, along the picture's own sides.
    const [sin, cos] = turned(0, 1, angle).map(Math.abs) as [number, number];
    const [wide, high] = [box.w * cos + box.h * sin, box.w * sin + box.h * cos];
    const s = Math.max(wide / w, high / h) * zoom;
    const top = box.wide ? 96 : 60;
    // Where the point is to be, from the window's middle.
    const [x, y] = turned(box.w * (at[0] - 0.5), top + (box.h - floor - top) * at[1] - box.h / 2, -angle);
    // So this is what lies in the middle, unless that would leave a corner of the window bare.
    const inside = (v: number, half: number) => Math.max(half, Math.min(1 - half, v));
    const middle = [
      inside(point[0] - x / (w * s), wide / (2 * w * s)) * w,
      inside(point[1] - y / (h * s), high / (2 * h * s)) * h,
    ] as [number, number];
    return pinned(middle, [box.w / 2, box.h / 2], s, angle);
  };
}
