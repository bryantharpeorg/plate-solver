// Where the Moon is, seen from the middle of the Earth, to about a fiftieth of a degree. Its way is pulled about by the
// Sun, so it takes a long sum: these are the largest terms of chapter 47 in Jean Meeus, Astronomical Algorithms.

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);

/**
 * How often four angles go into a term, and how much it adds. The angles: how far the Moon is ahead of the Sun, how far
 * the Sun and the Moon are past their nearest points, and how far the Moon is past where it crosses the Sun's way.
 */
type Term = [ahead: number, sun: number, moon: number, cross: number, adds: number, far?: number];

/** Along the Sun's way, in millionths of a degree, and what goes with it for how far off the Moon is, in metres. */
// prettier-ignore
const ALONG: Term[] = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
];

/** Above it or below. */
// prettier-ignore
const ABOVE: Term[] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
];

/** How far the clocks are behind the even time that the sky keeps, in seconds. The Moon goes half an arcsecond in each. */
const BEHIND_S = 69;

/** Its place along the Sun's way and above it, in degrees on the day's own axes, and how far off it is in kilometres. */
export function lunar(unix: number): { lon: number; lat: number; far: number } {
  const t = ((unix + BEHIND_S) / 86400 + 2440587.5 - 2451545) / 36525;
  const ahead = 297.8501921 + 445267.1114034 * t;
  const sun = 357.5291092 + 35999.0502909 * t;
  const moon = 134.9633964 + 477198.8675055 * t;
  const cross = 93.272095 + 483202.0175233 * t;
  const angle = ([a, b, c, d]: Term) => a * ahead + b * sun + c * moon + d * cross;
  const lon = 218.3164477 + 481267.88123421 * t + ALONG.reduce((sum, w) => sum + w[4] * sin(angle(w)), 0) / 1e6;
  return {
    lon: ((lon % 360) + 360) % 360,
    lat: ABOVE.reduce((sum, w) => sum + w[4] * sin(angle(w)), 0) / 1e6,
    far: 385000.56 + ALONG.reduce((sum, w) => sum + (w[5] ?? 0) * cos(angle(w)), 0) / 1e3,
  };
}
