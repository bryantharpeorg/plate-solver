// The finder camera's picture arrives as its sensor saw it: nearly all of it black, a bright
// star or two, and the rest too faint for a phone in the hand. This lifts the faint stars and
// leaves the sky black.

/** The grey that becomes black and the grey that becomes white, from how many pixels have each grey. */
export function levels(counts: ArrayLike<number>): { black: number; white: number } {
  let total = 0;
  for (let i = 0; i < 256; i += 1) total += counts[i] ?? 0;
  const at = (share: number) => {
    let seen = 0;
    for (let i = 0; i < 256; i += 1) {
      seen += counts[i] ?? 0;
      if (seen >= share * total) return i;
    }
    return 255;
  };
  // Most of the picture is sky, so its middle value is the sky's. A JPEG leaves a few greys of
  // ripple around each star, which must not be lifted with it.
  const black = at(0.5) + 2.6;
  return { black, white: Math.max(at(0.999), black + 36) };
}

/** What each grey turns into. */
export function curve({ black, white }: { black: number; white: number }): Uint8ClampedArray {
  const to = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i += 1) to[i] = 255 * Math.max(0, Math.min(1, (i - black) / (white - black))) ** 0.66;
  return to;
}

/** The same picture with other greys; or itself, where a page may not read pictures' pixels. */
export function regrey(
  img: HTMLImageElement,
  to: (grey: Uint8ClampedArray, w: number, h: number) => Uint8ClampedArray,
): HTMLElement {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx == null || canvas.width === 0) return img;
    ctx.drawImage(img, 0, 0);
    const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = picture;
    const grey = new Uint8ClampedArray(data.length / 4);
    for (let i = 0; i < grey.length; i += 1) grey[i] = data[4 * i]!;
    const greys = to(grey, canvas.width, canvas.height);
    for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = greys[i / 4]!;
    ctx.putImageData(picture, 0, 0);
    return canvas;
  } catch {
    return img;
  }
}

/** The faint stars lifted, on a sky that stays dark. */
export function lifted(grey: Uint8ClampedArray): Uint8ClampedArray {
  const counts = new Uint32Array(256);
  for (const v of grey) counts[v]! += 1;
  const to = curve(levels(counts));
  return grey.map((v) => to[v]!);
}

export const develop = (img: HTMLImageElement) => regrey(img, lifted);
