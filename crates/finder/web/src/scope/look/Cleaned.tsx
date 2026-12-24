// A photograph the way somebody wants to see it: as it came, or cleaned up.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import type { Look } from "./clean";
import { Photo } from "./Photo";
import { redrawable, type Redraw } from "./redraw";

export function Cleaned({
  look,
  rough = false,
  onDrawn,
  ...photo
}: Omit<ComponentProps<typeof Photo>, "clear"> & {
  look: Look | null;
  /** While a finger is on a slider: quickly rather than finely. */
  rough?: boolean;
  onDrawn?: (it: Redraw) => void;
}) {
  const it = useRef<Redraw | null>(null);
  const draw = () => {
    if (it.current == null) return;
    it.current.draw(look, rough);
    onDrawn?.(it.current);
  };
  const latest = useRef(draw);
  useLayoutEffect(() => void (latest.current = draw));
  // `Photo` wants the same one every time.
  const [clear] = useState(() => (img: HTMLImageElement) => {
    it.current = redrawable(img);
    latest.current();
    return it.current?.el ?? img;
  });
  useEffect(() => {
    // It takes a moment, and what was pressed should be seen to be pressed before that.
    let late: number | undefined;
    const frame = requestAnimationFrame(() => (late = window.setTimeout(() => latest.current())));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
    };
  }, [look?.bright, look?.dark, look == null, rough]);
  return <Photo {...photo} clear={clear} />;
}
