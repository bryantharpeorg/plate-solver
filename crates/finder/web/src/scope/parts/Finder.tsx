// What the finder camera sees, live, and where things in it fall on the screen.
import { useEffect } from "react";
import { useNight, watchLive, type Night } from "../console";
import type { Box } from "../look/edge";
import { cover, Photo } from "../look/Photo";
import { span } from "../words";

type Keep = Parameters<typeof cover>[1];

/** The finder camera's frame in its own pixels, which every place the console gives is in. */
export function finderSize(n: Night): { w: number; h: number } {
  const report = n.live?.report;
  const model = n.session?.node?.camera;
  return { w: report?.width ?? model?.width ?? 1456, h: report?.height ?? model?.height ?? 1088 };
}

/** From a finder camera pixel to the window, and back. */
export function finderMap(n: Night, box: Box, keep: Keep) {
  const { w, h } = finderSize(n);
  const { x, y, s } = cover(box, keep)(w, h);
  return {
    scale: s,
    to: (px: number, py: number): [number, number] => [x + px * s, y + py * s],
    from: (wx: number, wy: number): [number, number] => [(wx - x) / s, (wy - y) / s],
  };
}

/** How old the picture on show is, once that matters: a view that has stopped must not pass for the sky of now. */
export function LiveSince({ n, more = "" }: { n: Night; more?: string }) {
  if (n.live?.preview_seq == null) return <span>Waiting for the finder camera's picture</span>;
  const age = n.now - n.live.time;
  return <span>{age < STALE_S ? `Finder camera, live${more}` : `Finder camera, ${span(age)} ago`}</span>;
}
const STALE_S = 15;

export function FinderView({ box, keep = {} }: { box: Box; keep?: Keep }) {
  useEffect(watchLive, []);
  const seq = useNight().live?.preview_seq;
  return (
    <Photo
      finder
      src={seq != null ? `/api/live/preview.jpg?seq=${seq}` : null}
      alt="What the finder camera sees, live"
      place={cover(box, keep)}
    />
  );
}
