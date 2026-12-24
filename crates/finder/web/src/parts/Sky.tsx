// The real sky above the horizon the sheet makes, looking one way along it.
import { useEffect, useRef } from "react";
import { useNight } from "../console";
import type { Box } from "../look/edge";
import { drawMap, type Area, type Look } from "../sky/map";

export const lookAt = (az: number, box: Box): Look => ({
  az,
  w: box.w,
  h: box.h,
  scale: box.h * (box.wide ? 0.66 : 0.642),
});

/**
 * A canvas, sharp on this screen. `stamp` says what it shows: it is drawn again when that
 * changes, not every time the console answers.
 */
export function Canvas({
  box,
  label,
  stamp,
  draw,
}: {
  box: { w: number; h: number };
  label: string;
  stamp: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.("2d");
    if (canvas == null || ctx == null) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.w * dpr);
    canvas.height = Math.round(box.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx);
    // `draw` is a new function every time; the stamp is what decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp, box.w, box.h]);
  return <canvas ref={ref} className="canvas" role="img" aria-label={label} />;
}

export const MAP_STYLE = {
  star: "#fff",
  line: "rgba(255,255,255,0.3)",
  name: "rgba(255,255,255,0.8)",
  font: "500 13px Archivo, sans-serif",
};

/** Red light needs no canvas of its own: the page's filter turns everything on the glass red. */
export function SkyView({ box, look, clear = [] }: { box: Box; look: Look; clear?: Area[] }) {
  const n = useNight();
  const site = n.session?.site;
  const at = { site: { lat: site?.lat_deg ?? 40, lon: site?.lon_deg ?? 0 }, unix: n.now };
  return (
    <Canvas
      box={box}
      label="The sky tonight"
      // The sky turns a quarter of a degree a minute: once every twenty seconds is smooth enough.
      stamp={`${look.az} ${look.scale} ${Math.round(n.now / 20)} ${site?.lat_deg} ${site?.lon_deg} ${clear.map((a) => Math.round(a.left + a.top))}`}
      // The steps along the top and the words under them are not written over either.
      draw={(ctx) =>
        drawMap(ctx, look, at, MAP_STYLE, [{ left: 0, right: box.w, top: 0, bottom: box.wide ? 82 : 72 }, ...clear])
      }
    />
  );
}
