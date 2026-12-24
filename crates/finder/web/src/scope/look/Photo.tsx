// A picture that is replaced as better ones arrive. The one on screen stays until the next
// has fully come over the Wi-Fi, so it never blinks, and on a slow link the ones in between
// are skipped instead of queued.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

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
interface At {
  x: number;
  y: number;
  s: number;
  /** A quarter turn to the right about its top left corner, which then lies at its top right. */
  turned?: boolean;
}

export const transform = ({ x, y, s, turned }: At) =>
  `translate(${x}px, ${y}px)${turned ? " rotate(90deg)" : ""} scale(${s})`;

export function Photo({
  src,
  alt,
  place,
  smooth,
  clear,
  onSize,
}: {
  src: string | null;
  alt: string;
  place: Place;
  smooth?: boolean;
  /** For the finder camera's own picture, whose stars need lifting to show. */
  clear?: Clear;
  onSize?: (w: number, h: number, img: HTMLImageElement, src: string) => void;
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
    <div
      ref={plane}
      className="photo"
      role="img"
      aria-label={alt}
      data-smooth={(smooth && zoom.current.until > performance.now()) || undefined}
      data-star={(smooth && clear == null) || undefined}
      style={at && held ? { width: held.w, height: held.h, transform: transform(at) } : { opacity: 0 }}
    />
  );
}

/** A wide photo in a tall window, or the other way round. The sky has no right way up, so it may be turned. */
export const across = (box: { w: number; h: number }, w: number, h: number) =>
  Math.max(box.w / h, box.h / w) < 0.85 * Math.max(box.w / w, box.h / h);

/**
 * All of the picture and nothing cut off, in the middle of the window. One that can be shown a good deal larger on its
 * side is turned, as it is on a phone.
 */
export function whole(box: { w: number; h: number }): (w: number, h: number) => At {
  return (w, h) => {
    const [up, side] = [Math.min(box.w / w, box.h / h), Math.min(box.w / h, box.h / w)];
    if (side > 1.1 * up) return { x: (box.w + h * side) / 2, y: (box.h - w * side) / 2, s: side, turned: true };
    return { x: (box.w - w * up) / 2, y: (box.h - h * up) / 2, s: up };
  };
}

/**
 * Fill the window, keeping one point of the picture where it can be seen: clear of the steps
 * above and of the sheet's edge below. The point and its place are shares from 0 to 1. A photo
 * that shows more of itself lying on its side is turned; then its middle is what is kept.
 */
export function cover(
  box: { w: number; h: number; wide: boolean },
  {
    point = [0.5, 0.5],
    at = [0.5, 0.5],
    floor = 0,
    zoom = 1,
    turn = false,
  }: { point?: [number, number]; at?: [number, number]; floor?: number; zoom?: number; turn?: boolean },
): (w: number, h: number) => At {
  return (w, h) => {
    if (turn && across(box, w, h)) {
      const { x, y, s } = cover(box, { floor, zoom })(h, w);
      return { x: x + h * s, y, s, turned: true };
    }
    const s = Math.max(box.w / w, box.h / h) * zoom;
    const top = box.wide ? 96 : 60;
    const clamp = (v: number, size: number, room: number) => Math.min(0, Math.max(room - size, v));
    return {
      s,
      x: clamp(box.w * at[0] - point[0] * w * s, w * s, box.w),
      y: clamp(top + (box.h - floor - top) * at[1] - point[1] * h * s, h * s, box.h),
    };
  };
}
