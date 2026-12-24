// The last photograph of each target, small, kept on this phone. The console has no list of
// past pictures, and the list of what to shoot next is far better with your own in it.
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
  /** The run that took it, by which the whole picture may be here too. */
  run?: string;
}

let album: Record<string, Print> | null = null;

function open(): Record<string, Print> {
  if (album != null) return album;
  try {
    album = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Print>;
  } catch {
    album = {};
  }
  return album;
}

export const printOf = (id: string): Print | null => open()[id] ?? null;

/** The runs its pictures came from. */
export const bestRuns = () => new Set(Object.values(open()).flatMap(({ run }) => run ?? []));

export function keepPrint(id: string, print: Print) {
  // A few minutes on a cloudy night do not take the place of the one that took two hours.
  if ((printOf(id)?.photos ?? 0) > print.photos) return;
  const all = { ...open(), [id]: print };
  const oldest = Object.entries(all).sort(([, a], [, b]) => b.at - a.at);
  album = Object.fromEntries(oldest.slice(0, MOST));
  try {
    localStorage.setItem(KEY, JSON.stringify(album));
  } catch {
    // Full, or not allowed: it is still in the album until the page closes.
  }
}

const WIDTH = 720;

/** Make a small print of a picture on screen. */
export function shrink(img: HTMLImageElement, at: number, photos: number): Print | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(WIDTH, img.naturalWidth);
    canvas.height = Math.round((canvas.width * img.naturalHeight) / img.naturalWidth);
    const ctx = canvas.getContext("2d");
    if (ctx == null || canvas.height === 0) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.8);
    return { url, w: canvas.width, h: canvas.height, at, photos };
  } catch {
    return null;
  }
}
