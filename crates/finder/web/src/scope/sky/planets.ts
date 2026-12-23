// Where the planets are tonight, how bright and how big, to about a tenth of a degree: enough
// for a list and a curve. The console finds them with its own maths when it points. Orbits are
// JPL's approximate elements, good from 1800 to 2050; magnitudes are the Astronomical Almanac's.
import { days } from "./astro";
import type { Sight } from "./sights";

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const TILT = 23.43928;

/** Half the long axis (AU), eccentricity, then degrees: slant, mean longitude, perihelion, node. */
type Elements = [number, number, number, number, number, number];
/** An orbit at J2000, and how it changes in a century. */
type Orbit = [Elements, Elements];

// prettier-ignore
const EARTH: Orbit = [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]];

interface Planet {
  id: string;
  orbit: Orbit;
  /** Arcseconds across, seen from 1 AU. */
  width: number;
  /** Magnitude at 1 AU from the Sun and from us, for the angle between the two seen from the planet. */
  bright: (phase: number) => number;
  look: Sight["look"];
  shoot: Sight["shoot"];
  note: string;
}

// prettier-ignore
const PLANETS: Planet[] = [
  { id: "Mercury", width: 6.72, look: 1, shoot: 0, note: "Never far from the Sun. Catch it low at dusk or dawn",
    bright: (i) => -0.42 + 0.038 * i - 0.000273 * i ** 2 + 0.000002 * i ** 3,
    orbit: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]] },
  { id: "Venus", width: 16.82, look: 2, shoot: 0, note: "Shows phases like the Moon, and outshines every star",
    bright: (i) => -4.4 + 0.0009 * i + 0.000239 * i ** 2 - 0.00000065 * i ** 3,
    orbit: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]] },
  { id: "Mars", width: 9.36, look: 2, shoot: 0, note: "Look for a white polar cap and dark patches on the red",
    bright: (i) => -1.52 + 0.016 * i,
    orbit: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]] },
  { id: "Jupiter", width: 196.9, look: 3, shoot: 1, note: "Cloud belts, and four moons that change places every night",
    bright: (i) => -9.4 + 0.005 * i,
    orbit: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]] },
  { id: "Saturn", width: 165.5, look: 3, shoot: 1, note: "The rings, with its largest moon Titan as a star close by",
    bright: (i) => -8.88 + 0.044 * i,
    orbit: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]] },
  { id: "Uranus", width: 70.0, look: 1, shoot: 0, note: "A small pale green disc, not a point like the stars around it",
    bright: () => -7.19,
    orbit: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]] },
  { id: "Neptune", width: 67.0, look: 1, shoot: 0, note: "A tiny blue disc, found in 1846 by working out where to look",
    bright: () => -6.87,
    orbit: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]] },
];

type Vector = [number, number, number];
const length = ([x, y, z]: Vector) => Math.hypot(x, y, z);

/** A planet seen from the Sun, in AU along the plane of the Earth's orbit, `t` centuries from J2000. */
function fromSun([start, change]: Orbit, t: number): Vector {
  const [a, e, slant, longitude, perihelion, node] = start.map((v, i) => v + change[i]! * t) as Elements;
  const mean = ((longitude - perihelion) % 360) * RAD;
  // Kepler's equation, by Newton's method: five steps settle even Mercury.
  let eccentric = mean + e * Math.sin(mean);
  for (let i = 0; i < 5; i += 1)
    eccentric -= (eccentric - e * Math.sin(eccentric) - mean) / (1 - e * Math.cos(eccentric));
  const x = a * (Math.cos(eccentric) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(eccentric);
  const w = perihelion - node;
  const along = x * cos(w) - y * sin(w);
  const across = x * sin(w) + y * cos(w);
  return [
    along * cos(node) - across * sin(node) * cos(slant),
    along * sin(node) + across * cos(node) * cos(slant),
    across * sin(slant),
  ];
}

/** What Saturn's rings add to its light: the wider open they are to us, the more. */
function rings([x, y, z]: Vector): number {
  const far = Math.hypot(x, y, z);
  const longitude = Math.atan2(y, x) / RAD;
  const open = Math.abs((sin(28.075) * Math.hypot(x, y) * sin(longitude - 169.508) - cos(28.075) * z) / far);
  return -2.6 * open + 1.25 * open ** 2;
}

/** The seven planets as things to point at. A planet's name is its id; Mars is worth a look only when it is near. */
export function planets(unix: number): Sight[] {
  const t = days(unix) / 36525;
  const earth = fromSun(EARTH, t);
  return PLANETS.map(({ id, orbit, width, bright, look, shoot, note }) => {
    const sun = fromSun(orbit, t);
    const [x, y, z] = sun.map((v, i) => v - earth[i]!) as Vector;
    const [r, far, near] = [length(sun), length([x, y, z]), length(earth)];
    const phase = Math.acos(Math.min(1, (r * r + far * far - near * near) / (2 * r * far))) / RAD;
    const mag = bright(phase) + 5 * Math.log10(r * far) + (id === "Saturn" ? rings([x, y, z]) : 0);
    const across = width / far;
    const north = y * sin(TILT) + z * cos(TILT);
    return {
      id,
      name: "",
      kind: "planet",
      ra: (Math.atan2(y * cos(TILT) - z * sin(TILT), x) / RAD + 360) % 360,
      dec: Math.asin(north / far) / RAD,
      size: [across / 60, across / 60],
      pa: null,
      mag: Math.round(mag * 10) / 10,
      look: id === "Mars" ? (across > 12 ? 3 : across > 7 ? 2 : 1) : look,
      shoot,
      note,
    };
  });
}
