import { describe, expect, it } from "vitest";
import { FIGURES, NAMES, STARS } from "./bright.data";
import { drawMap, project, type Look } from "./map";

const SITE = { lat: 35, lon: -75 };
const WINTER = Date.parse("2026-12-23T01:40:30Z") / 1000;
const SUMMER = Date.parse("2026-07-15T02:40:30Z") / 1000;
const STYLE = { star: "#fff", line: "#777", name: "#ccc", font: "500 13px Archivo, sans-serif" };

const phone = (az: number): Look => ({ az, w: 390, h: 504, scale: 323 });
const laptop = (az: number): Look => ({ az, w: 1440, h: 860, scale: 568 });

/** Stands in for a canvas, which jsdom does not have, and keeps what is drawn on it. */
function draw(look: Look, unix: number, { lat = SITE.lat, letter = 7 } = {}) {
  const dots: { x: number; y: number; r: number }[] = [];
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const names: { name: string; left: number; right: number; top: number; bottom: number }[] = [];
  let from = [0, 0];
  const nothing = () => {};
  const ctx = {
    save: nothing,
    restore: nothing,
    beginPath: nothing,
    stroke: nothing,
    fill: nothing,
    moveTo: (x: number, y: number) => (from = [x, y]),
    lineTo: (x: number, y: number) => lines.push({ x1: from[0]!, y1: from[1]!, x2: x, y2: y }),
    arc: (x: number, y: number, r: number) => dots.push({ x, y, r }),
    measureText: (text: string) => ({ width: letter * text.length }),
    fillText: (name: string, x: number, y: number) =>
      names.push({ name, left: x, right: x + letter * name.length, top: y - 9, bottom: y + 2 }),
  };
  drawMap(ctx as unknown as CanvasRenderingContext2D, look, { site: { ...SITE, lat }, unix }, STYLE);
  return { dots, lines, names };
}
type Drawn = ReturnType<typeof draw>;

/** Whether a line passes through a name, felt for a pixel at a time. */
function runsThrough(line: Drawn["lines"][number], name: Drawn["names"][number]): boolean {
  const [across, down] = [line.x2 - line.x1, line.y2 - line.y1];
  const steps = Math.ceil(Math.hypot(across, down));
  for (let i = 0; i <= steps; i += 1) {
    const x = line.x1 + (across * i) / steps;
    const y = line.y1 + (down * i) / steps;
    if (x > name.left && x < name.right && y > name.top && y < name.bottom) return true;
  }
  return false;
}

/** The whole horizon at eight times through a year, on both sizes of screen, from three latitudes. */
const everywhere = [35, 60, -30].flatMap((lat) =>
  [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) =>
    [0, 40, 80, 120, 160, 200, 240, 280, 320].flatMap((az) =>
      [phone(az), laptop(az)].map((look) => ({
        look,
        ...draw(look, WINTER + i * 45.7 * 86400 + i * 3 * 3600, { lat }),
      })),
    ),
  ),
);

describe("project", () => {
  it("puts the horizon along the bottom edge, straight, with the way you look in the middle", () => {
    expect(project(120, 0, phone(120))).toEqual([195, 504]);
    for (let az = 0; az < 360; az += 5) expect(project(az, 0, phone(120))[1]).toBeCloseTo(504, 9);
  });

  it("puts east left of south and west right of it", () => {
    const [east, south, west] = [90, 180, 270].map((az) => project(az, 20, phone(180))[0]);
    expect(east).toBeLessThan(south!);
    expect(south).toBeLessThan(west!);
    expect(south).toBeCloseTo(195, 9);
  });

  it("looks across north without a seam", () => {
    const [x] = project(350, 0, phone(10));
    expect(x).toBeCloseTo(195 - 2 * 323 * Math.tan((10 * Math.PI) / 180), 6);
  });

  it("gives a degree its size near the middle, and overhead its place high above it", () => {
    const degree = (323 * Math.PI) / 180;
    expect(project(121, 0, phone(120))[0] - 195).toBeCloseTo(degree, 2);
    expect(504 - project(120, 1, phone(120))[1]).toBeCloseTo(degree, 2);
    const [x, y] = project(77, 90, phone(120));
    expect(x).toBeCloseTo(195, 6);
    expect(y).toBeCloseTo(504 - 2 * 323, 6);
  });

  it("keeps shapes: a small square in the sky is a square on the map, however high", () => {
    for (const alt of [5, 35, 65]) {
      const [x, y] = project(150, alt, phone(120));
      const across = project(150 + 0.01 / Math.cos((alt * Math.PI) / 180), alt, phone(120));
      const up = project(150, alt + 0.01, phone(120));
      const [a, b] = [across[0] - x, across[1] - y];
      const [c, d] = [up[0] - x, up[1] - y];
      expect(Math.hypot(a, b) / Math.hypot(c, d)).toBeCloseTo(1, 3);
      expect((a * c + b * d) / (Math.hypot(a, b) * Math.hypot(c, d))).toBeCloseTo(0, 3);
    }
  });

  it("puts what is straight behind far off to the side, not in the middle", () => {
    expect(project(300, 0, phone(120))[0]).toBeGreaterThan(1e5);
  });
});

describe("drawMap", () => {
  // Heights and directions by the console's own formulas, from its own list of stars.
  it.each([
    ["Sirius", 35, WINTER, 13.265, 121.766],
    ["Betelgeuse", 35, WINTER, 38.626, 110.976],
    ["Rigel", 35, WINTER, 34.379, 133.578],
    ["Aldebaran", 35, WINTER, 59.263, 119.781],
    ["Capella", 35, WINTER, 59.515, 57.159],
    ["Polaris", 35, WINTER, 35.622, 0.067],
    ["Dubhe", 35, WINTER, 16.48, 24.109],
    ["Deneb", 35, WINTER, 23.333, 310.109],
    ["Antares", 35, SUMMER, 27.73, 190.509],
    ["Spica", 35, SUMMER, 19.326, 240.064],
    ["Arcturus", 35, SUMMER, 48.155, 259.378],
    ["Altair", 35, SUMMER, 45.253, 115.915],
    ["Kochab", 60, WINTER, 44.047, 359.669],
    ["Vega", 60, WINTER, 19.532, 315.686],
    ["Achernar", -30, WINTER, 60.385, 198.88],
    ["Canopus", -30, WINTER, 44.723, 136.152],
    ["Fomalhaut", -30, WINTER, 41.029, 255.475],
    ["Acrux", -30, SUMMER, 34.93, 211.303],
    ["Hadar", -30, SUMMER, 46.68, 211.503],
  ])("puts %s where it stands at latitude %d, with its name beside it", (name, lat, unix, alt, az) => {
    for (const middle of [az, az - 20, az + 25]) {
      const { dots, names } = draw(phone(middle), unix, { lat });
      const [x, y] = project(az, alt, phone(middle));
      const near = dots.filter((dot) => Math.hypot(dot.x - x, dot.y - y) < 0.5);
      expect(near).toHaveLength(1);
      expect(near[0]!.r).toBeGreaterThan(2);
      const label = names.find((n) => n.name === name)!;
      const gap = Math.hypot(
        Math.max(label.left - x, 0, x - label.right),
        Math.max(label.top - y, 0, y - label.bottom),
      );
      expect(gap).toBeGreaterThan(near[0]!.r);
      expect(gap).toBeLessThan(16);
    }
  });

  it("draws a brighter star bigger", () => {
    const { dots } = draw(phone(120), WINTER);
    const size = (alt: number, az: number) => {
      const [x, y] = project(az, alt, phone(120));
      return dots.find((dot) => Math.hypot(dot.x - x, dot.y - y) < 0.5)!.r;
    };
    const [sirius, rigel, aldebaran] = [size(13.265, 121.766), size(34.379, 133.578), size(59.263, 119.781)];
    expect(sirius).toBe(Math.max(...dots.map((dot) => dot.r)));
    expect(sirius).toBeGreaterThan(rigel);
    expect(rigel).toBeGreaterThan(aldebaran);
    expect(aldebaran).toBeGreaterThan(4 * Math.min(...dots.map((dot) => dot.r)));
  });

  it("draws nothing below the horizon", () => {
    for (const { look, dots, lines, names } of everywhere) {
      expect(dots.length).toBeGreaterThan(20);
      expect(Math.max(...dots.map((dot) => dot.y + dot.r))).toBeLessThanOrEqual(look.h);
      expect(Math.max(...lines.flatMap((line) => [line.y1, line.y2]))).toBeLessThanOrEqual(look.h);
      expect(Math.max(0, ...names.map((name) => name.bottom))).toBeLessThanOrEqual(look.h);
    }
  });

  it("never lets a star behind you pull a line across the map", () => {
    // The longest line is 26°, which is never longer than twice the scale at the map's edges.
    for (const { look, lines } of everywhere)
      for (const { x1, y1, x2, y2 } of lines) expect(Math.hypot(x2 - x1, y2 - y1)).toBeLessThan(2 * look.scale);
  });

  it("keeps names off each other and inside the edges", () => {
    let seen = 0;
    for (const { look, names } of everywhere) {
      seen += names.length;
      names.forEach((a, i) => {
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.top).toBeGreaterThanOrEqual(0);
        expect(a.right).toBeLessThanOrEqual(look.w);
        for (const b of names.slice(i + 1))
          expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false);
      });
    }
    expect(seen).toBeGreaterThan(1500);
  });

  it("finds nearly every name a place that no line runs through", () => {
    const struck = everywhere.flatMap(({ lines, names }) =>
      names.map((name) => lines.some((line) => runsThrough(line, name))),
    );
    expect(struck.filter(Boolean).length).toBeLessThan(0.06 * struck.length);
  });

  it("leaves a name out rather than write it over another bright star", () => {
    // Adhara is at the right edge here, and to its left, where there is room, stands Wezen.
    const { dots, names } = draw(phone(97), WINTER);
    expect(names.map((n) => n.name)).toContain("Sirius");
    expect(names.map((n) => n.name)).not.toContain("Adhara");
    expect(dots.filter((dot) => dot.x > 370 && dot.y > 480 && dot.r > 2)).toHaveLength(1);
  });

  it("gives up the fainter star's name when two will not fit", () => {
    const roomy = draw(phone(120), WINTER).names.map((n) => n.name);
    const tight = draw(phone(120), WINTER, { letter: 25 }).names.map((n) => n.name);
    expect(tight.length).toBeLessThan(roomy.length);
    expect(roomy[0]).toBe("Sirius");
    expect(tight[0]).toBe("Sirius");
  });

  it("keeps a name on its side while the map turns, instead of hopping to and fro", () => {
    // Through this stretch the left and the right of Markab are by turns the clearer side.
    const sides = new Set<number>();
    for (let az = 226; az < 290; az += 0.5) {
      const name = draw(phone(az), WINTER).names.find((n) => n.name === "Markab")!;
      sides.add(Math.sign(Math.round((name.left + name.right) / 2 - project(262.935, 37.001, phone(az))[0])));
    }
    expect(sides.size).toBe(1);
  });

  it("turns with the sky from one minute to the next, and not in between", () => {
    const first = draw(phone(120), WINTER).dots;
    expect(draw(phone(120), WINTER + 20).dots).toEqual(first);
    expect(draw(phone(120), WINTER + 60).dots).not.toEqual(first);
  });
});

describe("the catalogue", () => {
  const inTwos = (run: string) => run.match(/\w\w/g)!.map((digits) => parseInt(digits, 36));
  const stars = STARS.match(/\w{7}/g)!.map((digits) => {
    const n = parseInt(digits, 36);
    return { ra: Math.floor(n / 1e6) / 50, dec: (Math.floor(n / 100) % 1e4) / 50 - 90, mag: (n % 100) / 10 - 2 };
  });
  const ball = ({ ra, dec }: { ra: number; dec: number }) => {
    const [a, d] = [(ra * Math.PI) / 180, (dec * Math.PI) / 180];
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)] as const;
  };

  it("holds every star to magnitude 4.6, brightest first", () => {
    expect(STARS.replace(/\s/g, "")).toHaveLength(7 * stars.length);
    expect(stars.filter((star) => star.mag <= 4.6).length).toBeGreaterThan(1000);
    stars.forEach((star, i) => {
      expect(star.ra).toBeLessThan(360);
      expect(Math.abs(star.dec)).toBeLessThanOrEqual(90);
      expect(star.mag).toBeGreaterThanOrEqual(stars[i - 1]?.mag ?? -1.5);
    });
  });

  it("has every star of every figure, and no line longer than 30 degrees", () => {
    expect(Object.keys(FIGURES).length).toBeGreaterThan(60);
    for (const [name, figure] of Object.entries(FIGURES))
      for (const run of figure.split(" ")) {
        expect(run, name).toMatch(/^(\w\w){2,}$/);
        const points = inTwos(run).map((i) => {
          expect(stars[i], `${name}, ${i}`).toBeDefined();
          return ball(stars[i]!);
        });
        points.slice(1).forEach((b, i) => {
          const a = points[i]!;
          expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], name).toBeGreaterThan(Math.cos((30 * Math.PI) / 180));
          expect(a, name).not.toEqual(b);
        });
      }
  });

  it("joins or names every star to magnitude 2.5, in the far south too", () => {
    const known = [
      ...NAMES.map(([star]) => star),
      ...Object.values(FIGURES).flatMap((f) => f.split(" ").flatMap(inTwos)),
    ];
    // By place, because the two stars of Alpha Centauri are one dot.
    const places = new Set(known.map((i) => `${stars[i]!.ra} ${stars[i]!.dec}`));
    expect(stars.filter((star) => star.mag <= 2.5 && !places.has(`${star.ra} ${star.dec}`))).toEqual([]);
  });

  it("names each star once, brightest first", () => {
    expect(new Set(NAMES.map(([, , name]) => name)).size).toBe(NAMES.length);
    NAMES.forEach(([star], i) => {
      expect(stars[star]).toBeDefined();
      expect(star).toBeGreaterThan(NAMES[i - 1]?.[0] ?? -1);
    });
  });
});
