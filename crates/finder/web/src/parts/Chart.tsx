// The picture that stands for a target: your own last photograph of it, or its real stars.
import { useEffect, useState } from "react";
import type { Box } from "../look/edge";
import { cover, transform, Round } from "../look/Photo";
import { useUi } from "../ui";
import { plainly } from "../position";
import { drawField, fieldOf, halfOf, type StarField } from "../sky/fields";
import type { Sight } from "../sky/sights";
import { capital } from "../words";
import { printOf } from "./album";
import { Canvas } from "./Sky";

const CHART = {
  star: "#fff",
  object: "rgba(255,255,255,0.9)",
  frame: "transparent",
};

function useField(id: string): StarField | null {
  const [got, setGot] = useState<{ id: string; field: StarField | null }>({ id: "", field: null });
  useEffect(() => {
    let live = true;
    fieldOf(id).then(
      (field) => live && setGot({ id, field }),
      () => undefined,
    );
    return () => void (live = false);
  }, [id]);
  return got.id === id ? got.field : null;
}

/** A square crop for a row in the list. */
export function Thumb({ sight, size }: { sight: Sight; size: number }) {
  const print = printOf(sight.id);
  const field = useField(sight.id);
  if (print != null)
    return (
      <span className="thumb">
        <img src={print.url} alt="" />
      </span>
    );
  return (
    <span className="thumb">
      <Canvas
        box={{ w: size, h: size }}
        label=""
        stamp={`${sight.id} ${field != null}`}
        draw={(ctx) => drawField(ctx, size, sight, field, { ...CHART, box: null, angle: 0 })}
      />
    </span>
  );
}

/**
 * A target's stars over the window, its middle at `at` and its field `side` across. A wide field drawn large
 * reaches far past the window; the canvas does not, because a phone leaves one that big blank. `angle`: what is up,
 * degrees from north through east, so that the stars lie turned that far clockwise.
 */
function Field({
  sight,
  field,
  box,
  at,
  side,
  label,
  angle = 0,
}: {
  sight: Sight;
  field: StarField | null;
  box: Box;
  at: [number, number];
  side: number;
  label: string;
  angle?: number | undefined;
}) {
  const [left, top] = [at[0] - side / 2, at[1] - side / 2];
  return (
    <Canvas
      box={box}
      label={label}
      stamp={`${sight.id} ${field != null} ${Math.round(side)} ${Math.round(left)} ${Math.round(top)} ${angle}`}
      draw={(ctx) => {
        ctx.translate(at[0], at[1]);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.translate(-side / 2, -side / 2);
        drawField(ctx, side, sight, field, { ...CHART, box: null, angle: 0 });
      }}
    />
  );
}

/** The stars around a target, its middle at `at`, drawn to scale: so many pixels to the arcminute. */
export function StarsAt({
  sight,
  box,
  at,
  scale,
  label,
  angle,
}: {
  sight: Sight;
  box: Box;
  at: [number, number];
  scale: number;
  label: string;
  angle?: number;
}) {
  const field = useField(sight.id);
  const side = halfOf(sight, field) * 120 * scale;
  return <Field sight={sight} field={field} box={box} at={at} side={side} label={label} angle={angle} />;
}

/** The same for the whole window. The object sits clear of the steps above and the edge below. */
export function Portrait({
  sight,
  box,
  floor,
  round,
}: {
  sight: Sight;
  box: Box;
  floor: number;
  /** Your own photograph of it has the button that turns it round, so far above the bottom of the window. */
  round?: number;
}) {
  const { upright } = useUi();
  const print = printOf(sight.id);
  const field = useField(sight.id);
  if (print != null) {
    const at = cover(box, { floor, turn: true, over: upright })(print.w, print.h);
    return (
      <>
        <img
          className="photo"
          src={print.url}
          alt={`Your photograph of ${sight.name || sight.id}`}
          style={{ width: print.w, height: print.h, transform: transform(at) }}
        />
        {round != null && at.turn ? <Round foot={round} /> : null}
      </>
    );
  }
  const top = box.wide ? 96 : 60;
  const free = box.h - floor - top;
  const moon = sight.kind === "moon";
  return (
    <Field
      sight={sight}
      field={field}
      box={box}
      at={[box.w / 2, top + free / 2]}
      // Of stars there are enough to fill the window. All of the Moon has to be in it.
      side={moon ? Math.min(box.w, free * 1.3) : Math.max(box.w, box.h)}
      label={moon ? "The Moon as it looks tonight" : `The stars around ${sight.name || plainly(sight.id)}`}
    />
  );
}

/**
 * Where the camera's frame falls in the window, and how large the field behind it is drawn. A target bigger than
 * the frame is drawn whole with the frame on it, as far as that leaves the frame a fair size.
 */
export function frameOn(
  box: Box,
  floor: number,
  frame: [number, number],
  sight: Sight,
  chart = printOf(sight.id) == null,
) {
  return placed(box, floor, frame, chart ? widthOf(sight) : 0, (full) => full * 0.36);
}

/** How wide a target is drawn, in arcminutes. */
export const widthOf = ({ size: [long, short], pa }: Sight) => (pa == null ? Math.sqrt(long * short) : long);

/** So much of the sky, in arcminutes, in the middle of the window, with what is larger behind it down to a least scale. */
export function placed(
  box: Box,
  floor: number,
  size: [number, number],
  behind: number,
  least: (full: number) => number,
) {
  const narrow = box.w < 340;
  const top = box.wide ? 96 : narrow ? 76 : 88;
  const [w0, h0] = [box.w - 2 * (box.wide ? 72 : box.m), box.h - floor - top - (box.wide ? 40 : narrow ? 6 : 14)];
  const room = { w: Math.max(0, w0), h: Math.max(0, h0) };
  const full = Math.min(room.w / size[0], room.h / size[1]);
  const whole = behind > 0 ? Math.min(room.w, room.h) / (behind * 1.06) : full;
  const scale = Math.min(full, Math.max(least(full), whole));
  const [w, h] = [size[0] * scale, size[1] * scale];
  return { x: (box.w - w) / 2, y: top + (room.h - h) / 2, w, h, scale };
}

/**
 * What the camera will take in: the frame as large as it fits, and what lies past its edges, faint. `beside`: how far east
 * and north of the target somebody has framed it, in arcminutes. `chart`: its stars, and not the last photograph of it.
 */
export function Framed({
  sight,
  box,
  floor,
  frame,
  beside,
  chart = beside != null || printOf(sight.id) == null,
}: {
  sight: Sight;
  box: Box;
  floor: number;
  frame: [number, number];
  beside?: { east: number; north: number } | null | undefined;
  chart?: boolean;
}) {
  const print = chart ? null : printOf(sight.id);
  const field = useField(sight.id);
  const at = frameOn(box, floor, frame, sight, chart);
  // North is up and east is left, so what lies west of the middle of the frame is on its right.
  const [cx, cy] = [
    at.x + at.w / 2 + (beside?.east ?? 0) * at.scale,
    at.y + at.h / 2 + (beside?.north ?? 0) * at.scale,
  ];
  if (print != null) {
    // A photograph taken with this camera is one frame wide already.
    const s = at.w / print.w;
    return (
      <img
        className="photo"
        src={print.url}
        alt={`Your photograph of ${sight.name || sight.id}`}
        style={{
          width: print.w,
          height: print.h,
          transform: `translate(${at.x}px, ${cy - (print.h * s) / 2}px) scale(${s})`,
        }}
      />
    );
  }
  return (
    <Field
      sight={sight}
      field={field}
      box={box}
      at={[cx, cy]}
      side={halfOf(sight, field) * 120 * at.scale}
      label={`${sight.name || capital(plainly(sight.id))} in the camera's frame`}
    />
  );
}
