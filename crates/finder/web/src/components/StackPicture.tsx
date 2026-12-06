import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { StackView } from "../api";
import { useColourHold } from "../useColourHold";

/** FR-018's scale bounds and wheel step. */
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const WHEEL_STEP = 1.25;

interface Zoom {
  k: number;
  x: number;
  y: number;
}

interface Point {
  x: number;
  y: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function exposure(seconds: number): string {
  const whole = Math.floor(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

export function StackPicture({ stack, night }: { stack: StackView; night: boolean }) {
  const { held, bind } = useColourHold(night);
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastDistance = useRef<number | null>(null);
  const [zoom, setZoom] = useState<Zoom>({ k: MIN_SCALE, x: 0, y: 0 });
  const preview = stack.preview;

  /** A client point as a point of the frame's box. */
  const point = (event: { clientX: number; clientY: number }): Point => {
    const box = frame.current?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };

  /** The scale held within FR-018's 1 to 4, the translation within its bounds. */
  const bounded = (next: Zoom): Zoom => {
    const box = frame.current?.getBoundingClientRect();
    const k = clamp(next.k, MIN_SCALE, MAX_SCALE);
    return {
      k,
      x: clamp(next.x, (box?.width ?? 0) * (1 - k), 0),
      y: clamp(next.y, (box?.height ?? 0) * (1 - k), 0),
    };
  };

  /** Zoom to k about the frame point p, which stays put: t' = p − (p − t) × k'/k. */
  const zoomedAbout = (current: Zoom, p: Point, k: number): Zoom => {
    const next = clamp(k, MIN_SCALE, MAX_SCALE);
    return bounded({
      k: next,
      x: p.x - ((p.x - current.x) * next) / current.k,
      y: p.y - ((p.y - current.y) * next) / current.k,
    });
  };

  // The wheel is heard natively: React makes its own wheel listener passive, and
  // the page must not scroll while the picture zooms.
  useEffect(() => {
    const element = frame.current;
    if (!element || !preview) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const p = point(event);
      setZoom((current) => zoomedAbout(current, p, event.deltaY < 0 ? current.k * WHEEL_STEP : current.k / WHEEL_STEP));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
    // point and zoomedAbout read refs only; preview mounts the frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  if (!preview) return null;

  const onDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    const p = point(event);
    setZoom((current) => zoomedAbout(current, p, current.k === MIN_SCALE ? 3 : MIN_SCALE));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.set(event.pointerId, point(event));
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      lastDistance.current = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
    // Keep the moves of a drag that leaves the frame; jsdom has no capture.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // no pointer capture in this environment
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const p = point(event);
    pointers.current.set(event.pointerId, p);
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const midpoint = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const from = lastDistance.current;
      lastDistance.current = distance;
      if (from !== null && from > 0) {
        setZoom((current) => zoomedAbout(current, midpoint, (current.k * distance) / from));
      }
      return;
    }
    setZoom((current) => {
      if (current.k <= MIN_SCALE) return current;
      return bounded({
        k: current.k,
        x: current.x + p.x - previous.x,
        y: current.y + p.y - previous.y,
      });
    });
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    lastDistance.current = null;
  };

  const transform = zoom.k === MIN_SCALE ? undefined : `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.k})`;

  return (
    <figure aria-label="Stack picture" className="space-y-3">
      <div
        ref={frame}
        className="touch-none overflow-hidden border border-ink bg-photo"
        onDoubleClick={onDoubleClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <img
          alt={`Stack of ${stack.stacked} subs`}
          src={preview}
          className={held ? "block h-auto w-full" : "photo block h-auto w-full"}
          style={{ transform, transformOrigin: "0 0" }}
        />
      </div>
      <figcaption className="quiet">{`Stack of ${stack.stacked} subs · ${exposure(stack.exposure_s)} of exposure`}</figcaption>
      {night && (
        <>
          <button type="button" className="button" aria-pressed={held} {...bind}>
            Hold to see colour
          </button>
          <p className="quiet">
            The picture is red at night. Hold the control to see its colours for up to 10 seconds.
          </p>
        </>
      )}
    </figure>
  );
}
