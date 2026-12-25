// The best photograph of each target, small, kept on this phone, also for when the telescope's
// computer is off. The list of what to shoot next is far better with your own in it.
import { itself } from "../framing";
import type { Look } from "../look/clean";
import type { Picture } from "../look/redraw";
import { stored } from "../place";

const KEY = "finder.album";
const MOST = 60;

export interface Print {
  /** A small JPEG, as a data address. */
  url: string;
  w: number;
  h: number;
  /** When it was taken, and from how many photos. */
  at: number;
  photos: number;
  /** How many seconds of light are in it, where that was noted down. */
  light?: number;
  /** The run that took it, by which the whole picture may be here too. */
  run?: string;
  /** How it was drawn, where not as the console does. */
  look?: Look;
}

type Album = Record<string, Print>;
let album: Album | null = null;

const read = () => stored<Album>(KEY) ?? {};
const open = () => (album ??= read());

type Much = Pick<Print, "photos" | "light">;
/** There is less in it than in the other: less light, or fewer photos where nobody knows that. */
export const poorer = (a: Much, b: Much) =>
  a.light != null && b.light != null ? a.light < b.light : a.photos < b.photos;

/** The same page in another tab may have kept some since this one read them. */
function renew(): Album {
  const all = { ...open() };
  for (const [id, print] of Object.entries(read())) if (all[id] == null || poorer(all[id], print)) all[id] = print;
  return (album = all);
}

/** However a target was framed, there is one print of it. */
export const printOf = (id: string): Print | null => open()[itself(id)] ?? null;

/** The runs its pictures came from. */
export const bestRuns = () => new Set(Object.values(renew()).flatMap(({ run }) => run ?? []));

export function keepPrint(target: string, print: Print) {
  const [id, all] = [itself(target), renew()];
  // A few minutes on a cloudy night do not take the place of the one that took two hours.
  if (all[id] != null && poorer(print, all[id])) return;
  const newest = Object.entries({ ...all, [id]: print }).sort(([, a], [, b]) => b.at - a.at);
  const kept = newest.slice(0, MOST);
  album = Object.fromEntries(kept);
  // A phone may have room for thirty of them only, and then the oldest make way. Where it is allowed to keep none at all
  // they are in the album until the page closes.
  for (; kept.length > 0; kept.pop()) {
    try {
      return localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
    } catch {
      // No room for so many.
    }
  }
}

const WIDTH = 720;

/** Make a small print of a picture on screen. */
export function shrink(img: Picture, at: number, photos: number): Print | null {
  try {
    const [w, h] = "naturalWidth" in img ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height];
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(WIDTH, w);
    canvas.height = Math.round((canvas.width * h) / w);
    const ctx = canvas.getContext("2d");
    if (ctx == null || canvas.height === 0) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.8);
    return { url, w: canvas.width, h: canvas.height, at, photos };
  } catch {
    return null;
  }
}
