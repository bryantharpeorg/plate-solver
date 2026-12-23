// The picture that stands for a target: your own last photograph of it, or its real stars.
import { useEffect, useState } from "react";
import type { Box } from "../look/edge";
import { cover, transform } from "../look/Photo";
import { drawField, fieldOf, type StarField } from "../sky/fields";
import type { Sight } from "../sky/sights";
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
 * reaches far past the window; the canvas does not, because a phone leaves one that big blank.
 */
function Field({
  sight,
  field,
  box,
  at,
  side,
  label,
}: {
  sight: Sight;
  field: StarField | null;
  box: Box;
  at: [number, number];
  side: number;
  label: string;
}) {
  const [left, top] = [at[0] - side / 2, at[1] - side / 2];
  return (
    <Canvas
      box={box}
      label={label}
      stamp={`${sight.id} ${field != null} ${Math.round(side)} ${Math.round(left)} ${Math.round(top)}`}
      draw={(ctx) => {
        ctx.translate(left, top);
        drawField(ctx, side, sight, field, { ...CHART, box: null, angle: 0 });
      }}
    />
  );
}

/** The same for the whole window. The object sits clear of the steps above and the edge below. */
export function Portrait({ sight, box, floor }: { sight: Sight; box: Box; floor: number }) {
  const print = printOf(sight.id);
  const field = useField(sight.id);
  if (print != null) {
    const at = cover(box, { floor, turn: true })(print.w, print.h);
    return (
      <img
        className="photo"
        src={print.url}
        alt={`Your photograph of ${sight.name || sight.id}`}
        style={{ width: print.w, height: print.h, transform: transform(at) }}
      />
    );
  }
  const top = box.wide ? 96 : 60;
  return (
    <Field
      sight={sight}
      field={field}
      box={box}
      at={[box.w / 2, top + (box.h - floor - top) / 2]}
      side={Math.max(box.w, box.h)}
      label={`The stars around ${sight.name || sight.id}`}
    />
  );
}

/**
 * Where the camera's frame falls in the window, and how large the field behind it is drawn. A target bigger than
 * the frame is drawn whole with the frame on it, as far as that leaves the frame a fair size.
 */
export function frameOn(box: Box, floor: number, frame: [number, number], sight: Sight) {
  const top = box.wide ? 96 : 88;
  const room = { w: box.w - 2 * (box.wide ? 72 : box.m), h: box.h - floor - top - (box.wide ? 40 : 14) };
  const full = Math.min(room.w / frame[0], room.h / frame[1]);
  const [long, short] = sight.size;
  const across = printOf(sight.id) != null ? 0 : sight.pa == null ? Math.sqrt(long * short) : long;
  const scale = Math.min(full, Math.max(full * 0.36, Math.min(room.w, room.h) / (across * 1.06)));
  const [w, h] = [frame[0] * scale, frame[1] * scale];
  return { x: (box.w - w) / 2, y: top + (room.h - h) / 2, w, h, scale };
}

/** What the camera will take in: the frame as large as it fits, and what lies past its edges, faint. */
export function Framed({
  sight,
  box,
  floor,
  frame,
}: {
  sight: Sight;
  box: Box;
  floor: number;
  frame: [number, number];
}) {
  const print = printOf(sight.id);
  const field = useField(sight.id);
  const at = frameOn(box, floor, frame, sight);
  const [cx, cy] = [at.x + at.w / 2, at.y + at.h / 2];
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
      side={field != null ? field.half * 120 * at.scale : Math.max(box.w, box.h)}
      label={`${sight.name || sight.id} in the camera's frame`}
    />
  );
}
