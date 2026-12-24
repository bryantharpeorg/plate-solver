// A photograph on the page that can be drawn another way while somebody looks at it.
import { paint, study, type Found, type Look } from "./clean";

export type Picture = HTMLImageElement | HTMLCanvasElement;

/** How strongly the console had brightened each picture that it gave out, by its address. */
const strengths = new Map<string, number>();
export function drawnWith(url: string, s: number) {
  // It names a new strength a second before it has the picture for that, so its first word on each one counts.
  if (!strengths.has(url)) strengths.set(url, s);
}

/** All that is needed to draw one. Half its size is enough while a finger is on a slider. */
interface Plate {
  of: string;
  whole: ImageData;
  half: ImageData;
  found: Found;
}
/** The last two. The window shows the same one as the photo up close, and to look into it takes a moment. */
let plates: Plate[] = [];

function read(img: HTMLImageElement, part: number): ImageData | null {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.ceil(img.naturalWidth * part), Math.ceil(img.naturalHeight * part)];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
}

function plateOf(img: HTMLImageElement, of: string, s: number): Plate | null {
  const had = plates.find((plate) => plate.of === of);
  if (had != null) return had;
  const [whole, half] = [read(img, 1), read(img, 0.5)];
  if (whole == null || half == null) return null;
  const plate = { of, whole, half, found: study(whole, s) };
  plates = [plate, ...plates].slice(0, 2);
  return plate;
}

export interface Redraw {
  /** What lies on the page in the picture's place. */
  el: HTMLElement;
  /** Draw it so, or as it came. */
  draw: (look: Look | null, rough?: boolean) => void;
  /** What is seen of the two. */
  shown: () => Picture;
  /** How dark its sky is where nobody has said it, once it has been drawn. */
  dark: () => number | undefined;
}

/** Not one whose strength nobody knows. A small copy looks already as it should. */
export function redrawable(img: HTMLImageElement): Redraw | null {
  const of = img.getAttribute("src") ?? "";
  const s = strengths.get(of);
  if (s == null) return null;
  const [el, canvas] = [document.createElement("div"), document.createElement("canvas")];
  el.append(img);
  let plate: Plate | null = null;
  return {
    el,
    draw: (look, rough = false) => {
      if (look != null) plate ??= plateOf(img, of, s);
      const ctx = look != null && plate != null ? canvas.getContext("2d") : null;
      if (look == null || plate == null || ctx == null) return canvas.remove();
      const from = rough ? plate.half : plate.whole;
      const into = ctx.createImageData(from.width, from.height);
      paint(from, plate.found, look, into.data);
      [canvas.width, canvas.height] = [from.width, from.height];
      ctx.putImageData(into, 0, 0);
      if (canvas.parentNode == null) el.append(canvas);
    },
    shown: () => (canvas.parentNode != null ? canvas : img),
    dark: () => plate?.found.dark,
  };
}
