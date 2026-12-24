// The star being focused, close up. The view keeps one scale while the star shrinks inside
// it, then steps in, so getting smaller always looks like getting smaller.
import { useEffect } from "react";
import type { FocusStar, ImagingFrame } from "../../api";
import { getNight, noteLook, noteRing } from "../console";
import { starOf } from "../guide";
import type { Box } from "../look/edge";
import { Photo } from "../look/Photo";
import { between, findRing, starWidth, type Ring } from "./ring";
import { buzz, hear, rest } from "./sound";

/** How many sensor pixels the window is wide, from far out to sharp. */
const SPANS = [1600, 1100, 800, 560, 400, 256, 180, 128, 90, 64, 48];
let span = SPANS[0]!;

/** The span for a star this wide: it stays until the star outgrows it or gets lost in it. */
export function spanFor(px: number): number {
  if (px * 2.3 > span || px * 5 < span) span = [...SPANS].reverse().find((s) => s >= px * 3) ?? SPANS[0]!;
  return span;
}

/** How many CSS pixels the span fills: the window's width, or less where a window that wide is too low for it. */
export const reach = (box: Box) => Math.min(box.w, (box.h - (box.wide ? 96 : 66)) * (box.wide ? 1.5 : 1.25));

/** The middle of the close-up: between the steps and the ground, a little above centre. */
export const starAt = (box: Box) => ({
  x: box.w / 2,
  y: (box.wide ? 96 : 66) + (box.h * 0.8 - (box.wide ? 96 : 66)) * 0.47,
});

/** Where the star is in each of the last pictures: the one on screen can be a reading or two behind. */
const seen = new Map<string, Pick<FocusStar, "window" | "x" | "y">>();
/** What part of the sensor each frame read out. The star's own window is where the next one will look. */
const windows = new Map<number, FocusStar["window"]>();
const lately = <K, V>(map: Map<K, V>, key: K, value: V) => {
  map.set(key, value);
  if (map.size > 12) map.delete(map.keys().next().value!);
};

/** The sound engine is awake while a star is on the screen. */
function useEars() {
  useEffect(() => {
    rest(false);
    return () => rest(true);
  }, []);
}

/** What the palm has been told already, so that coming back to the screen does not say it twice. */
let felt = { found: false, passed: false };

export function StarView({
  box,
  star,
  since,
  frame,
}: {
  box: Box;
  star: FocusStar;
  since: number;
  frame: ImagingFrame | undefined;
}) {
  const { frame_id, px, last_px } = star;
  const middle = starAt(box);
  const src = frame_id != null ? `/api/imaging/frames/${frame_id}/preview.jpg` : null;
  if (frame?.roi != null) lately(windows, frame.id, frame.roi);
  if (src != null) lately(seen, src, { window: windows.get(frame_id!) ?? star.window, x: star.x, y: star.y });
  useEffect(() => {
    const size = last_px ?? px;
    if (frame_id != null && size != null) hear(size, star.found);
    // One tone for one frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame_id]);
  useEars();
  useEffect(() => {
    const { found, passed } = star;
    if (found && !felt.found) buzz([60, 60, 160]);
    else if (passed && !felt.passed && !found) buzz([40]);
    felt = { found, passed };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [star.passed, star.found]);
  return (
    <Photo
      smooth
      src={src}
      alt="The star being focused, close up"
      onSize={(w, _h, img, shown) => {
        const { window: win, x, y } = seen.get(shown) ?? star;
        const k = w / win.width;
        const { width, two } = look(img, (x - win.x) * k, (y - win.y) * k, (px ?? 24) * k);
        noteLook(starOf({ since, star }), width != null ? width / k : null, two);
      }}
      place={(w, _h, shown) => {
        const { window: win, x, y } = seen.get(shown) ?? star;
        const k = reach(box) / Math.min(spanFor(px ?? 48), Math.max(win.width, win.height));
        return { s: (k * win.width) / w, x: middle.x - (x - win.x) * k, y: middle.y - (y - win.y) * k };
      }}
    />
  );
}

const SIDE = 96;
let pad: CanvasRenderingContext2D | null = null;

/**
 * How wide the star at this point of a picture looks, and whether the point is between two, all in the picture's
 * pixels. The console says that it is `px` wide, and measures the light up to one and a half times that far out.
 */
function look(img: HTMLImageElement, x: number, y: number, px: number): { width: number | null; two: boolean } {
  const reach = Math.max(24, px * 6);
  const nothing = { width: null, two: false };
  try {
    pad ??= Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }).getContext("2d", {
      willReadFrequently: true,
    });
    if (pad == null) return nothing;
    pad.fillStyle = "#000";
    pad.fillRect(0, 0, SIDE, SIDE);
    pad.drawImage(img, x - reach / 2, y - reach / 2, reach, reach, 0, 0, SIDE, SIDE);
    const { data } = pad.getImageData(0, 0, SIDE, SIDE);
    const grey = Float32Array.from({ length: SIDE * SIDE }, (_, i) =>
      Math.max(data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!),
    );
    const width = starWidth(grey, SIDE);
    return { width: width && (width * reach) / SIDE, two: between(grey, SIDE, (1.5 * px * SIDE) / reach) };
  } catch {
    return nothing;
  }
}

/** Where the last rough picture's brightest ring is, as shares of the picture, and its width in sensor pixels. */
let rough: { x: number; y: number; width: number } | null = null;
export const lastRough = () => rough;

const GREY_WIDTH = 412;

/** Read the brightest ring out of a picture that has just arrived. Undefined where this browser can't. */
function measure(img: HTMLImageElement, w: number, h: number): Ring | null | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = GREY_WIDTH;
  canvas.height = Math.round((h / w) * GREY_WIDTH);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx == null) return undefined;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const grey = new Float32Array(canvas.width * canvas.height);
  for (let i = 0; i < grey.length; i += 1) grey[i] = (data[4 * i]! + data[4 * i + 1]! + data[4 * i + 2]!) / 3;
  return findRing(grey, canvas.width, canvas.height);
}

/** The whole field while no star is small enough to follow, moved in on its brightest ring. */
export function RoughView({ box, frame, sensor, since }: { box: Box; frame: number; sensor: number; since: number }) {
  const middle = starAt(box);
  useEars();
  return (
    <Photo
      smooth
      src={`/api/imaging/frames/${frame}/preview.jpg`}
      alt="The camera's picture, moved in on its brightest star"
      onSize={(w, h, img, shown) => {
        // On a slow link the picture that has come is not always the newest.
        const its = Number(/frames\/(\d+)/.exec(shown)?.[1] ?? frame);
        let ring: Ring | null | undefined;
        try {
          ring = measure(img, w, h);
        } catch {
          // A picture whose pixels may not be read still shows; there is just no number with it.
        }
        const scale = sensor / GREY_WIDTH;
        rough = ring ? { x: ring.x / GREY_WIDTH, y: ring.y / ((h / w) * GREY_WIDTH), width: ring.width * scale } : null;
        noteRing(since, its, ring && ring.width * scale);
      }}
      place={(w, h) => {
        const seen = rough != null && getNight().rings.length > 0 ? rough : null;
        if (seen == null) {
          const s = Math.max(box.w / w, box.h / h);
          return { s, x: (box.w - w * s) / 2, y: (box.h - h * s) / 2 };
        }
        const s = Math.max((reach(box) * sensor) / spanFor(seen.width) / w, box.w / w);
        return { s, x: middle.x - seen.x * w * s, y: middle.y - seen.y * h * s };
      }}
    />
  );
}
