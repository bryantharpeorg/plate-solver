// Which way is up in the finder camera's picture. The camera sits on the tube at whatever angle it was screwed on,
// and a picture that lies on its side moves the wrong way under a push. The console says where up is only when it
// has matched the stars. So the phone keeps the angle: under a cloud, or while the finder is focused, the picture
// must not swing back in somebody's hands.

/** Where up lies, in degrees to the right of the picture's own top. */
export interface Up {
  /** None before a first match that this phone has seen. */
  deg: number | null;
  /** The last report said something else. One alone may be a wrong match, or a tube on its way past overhead. */
  other: boolean;
}

/** What is less than this off is not seen, and a picture that keeps turning a little is. */
const SLIGHT = 2;
/** Higher than this, up turns fast with the smallest push, and soon turns back. */
const STEEP = 80;

const between = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** What to go by after one more report. `up` is missing where the stars did not match, `height` where nobody knows it. */
export function upright(was: Up, up: number | undefined, height: number | undefined): Up {
  if (up == null) return was;
  if (was.deg == null) return { deg: up, other: false };
  const other = between(up, was.deg) > SLIGHT && (height ?? 0) < STEEP;
  return other && was.other ? { deg: up, other: false } : { ...was, other };
}
