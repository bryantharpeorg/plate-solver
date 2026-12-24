// What the finder camera sees, live, and where things in it fall on the screen.
import { useEffect } from "react";
import { getNight, notePicture, useNight, watchLive, type Night } from "../console";
import { develop, lifted, regrey } from "../look/develop";
import { drawn } from "../guide";
import type { Box } from "../look/edge";
import { cover, onto, Photo, pinned, under } from "../look/Photo";
import { recording } from "../recording";
import { softest } from "../soft";
import { span } from "../words";
import { clearly, even, pick, spots, type Even, type Spot } from "./spot";
import { reach, starAt } from "./Star";

type Keep = Parameters<typeof cover>[1];

/** The finder camera's frame in its own pixels, which every place the console gives is in. */
export function finderSize(n: Night): { w: number; h: number } {
  const report = n.live?.report;
  const model = n.session?.node?.camera;
  return { w: report?.width ?? model?.width ?? 1456, h: report?.height ?? model?.height ?? 1088 };
}

/** How far its picture is turned to the right so that up in it is up. The console may know before this phone does. */
const lean = (n: Night) => -(n.up.deg ?? n.session?.pointing?.up_deg ?? 0);

/** Its picture in the window, the right way up. Whatever is drawn on it, or tapped, goes by the same. */
const standing = (n: Night, box: Box, keep: Keep) => cover(box, { ...keep, angle: lean(n) });

/**
 * From a finder camera pixel to the window, and back. What the console gives as a direction in the picture is so
 * many degrees further to the right in the window as `turn` says.
 */
export function finderMap(n: Night, box: Box, keep: Keep) {
  const { w, h } = finderSize(n);
  const at = standing(n, box, keep)(w, h);
  return {
    scale: at.s,
    turn: at.turn ?? 0,
    to: (px: number, py: number) => onto(at, px, py),
    from: (wx: number, wy: number) => under(at, wx, wy),
  };
}

/**
 * How old the picture on show is, once that matters: a view that has stopped must not pass for the sky of now.
 * `more` is left out where the window is too narrow for it.
 */
export function LiveSince({ n, live, more = "" }: { n: Night; live?: string; more?: string }) {
  if (n.live?.preview_seq == null) return <span>Waiting for the finder camera's picture</span>;
  const age = n.now - n.live.time;
  const now = live ?? (recording(n) ? "Recording the finder" : (drawn(n) ?? "Finder camera, live"));
  if (age >= STALE_S) return <span>Finder camera, {span(age)} ago</span>;
  return (
    <span className="oneline">
      {now}
      {more !== "" && <span>{more}</span>}
    </span>
  );
}
const STALE_S = 15;

const picture = (n: Night) => (n.live?.preview_seq != null ? `/api/live/preview.jpg?seq=${n.live.preview_seq}` : null);

/** What was read from each picture, and the star that was read last. */
const read = new WeakMap<HTMLImageElement, Spot | null>();
let star: Spot | null = null;

/** Reads the stars' width while the focuser is turned, whatever is shown of the picture then. */
const reading = (draw: (grey: Uint8ClampedArray, even: Even, spot: Spot | null) => Uint8ClampedArray) => {
  return (img: HTMLImageElement) =>
    regrey(img, (grey, w, h) => {
      const level = even(grey, w, h);
      const spot = pick(spots(level, grey), star);
      star = spot ?? star;
      read.set(img, spot);
      return draw(grey, level, spot);
    });
};
const lift = reading(lifted);
const soften = reading((_, level, spot) => clearly(level, spot));

const noted = (sensor: number) => (w: number, _h: number, img: HTMLImageElement, src: string) => {
  // Where a page may not read pictures' pixels it still shows them; there is just no number with it.
  const spot = read.get(img) ?? null;
  notePicture(Number(src.split("=")[1]), spot && (spot.width * sensor) / w, spot?.light);
};

/** `turning`: its own focuser is being turned, and `sensor` is how many pixels the camera has across. */
export function FinderView({ box, keep = {}, turning }: { box: Box; keep?: Keep; turning?: { sensor: number } }) {
  const n = useNight();
  useEffect(watchLive, []);
  return (
    <Photo
      clear={turning ? lift : develop}
      src={picture(n)}
      alt="What the finder camera sees, live"
      onSize={turning && noted(turning.sensor)}
      place={standing(n, box, keep)}
    />
  );
}

/**
 * CSS pixels for one of the finder camera's, with a star this wide in view. The smaller it gets the closer the view
 * is, but not so close that it would look as large as before: there are five seconds between two pictures, and which
 * way it goes has to be plain from them.
 */
export const softScale = (box: Box, sensor: number, width: number) =>
  Math.max((0.26 * reach(box) * (width / 100) ** 0.65) / width, box.w / sensor);

/** The same picture while its stars are too soft for the console: moved in on the brightest. */
export function SoftView({ box, sensor }: { box: Box; sensor: number }) {
  const n = useNight();
  useEffect(watchLive, []);
  const middle = starAt(box);
  return (
    <Photo
      smooth
      clear={soften}
      src={picture(n)}
      alt="What the finder camera sees, moved in on its brightest star"
      onSize={noted(sensor)}
      place={(w, h, _src, img) => {
        const width = softest(getNight().finderTurned.soft);
        // The sky drifts and a hand on the focuser shakes it, so each picture is placed by its own star.
        const at = read.get(img) ?? star;
        if (width == null || at == null) return standing(n, box, {})(w, h);
        return pinned([at.x, at.y], [middle.x, middle.y], (softScale(box, sensor, width) * sensor) / w, lean(n));
      }}
    />
  );
}
