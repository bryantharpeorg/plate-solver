import { describe, expect, it } from "vitest";
import { BRIGHT, paint, study, type Look, type Pixels } from "./clean";

type Rgb = [number, number, number];
const [W, H] = [480, 320];

/** A picture as the console draws it with so much `s`, from the light of each spot. */
function drawn(of: (x: number, y: number) => Rgb, s = 10, [w, h] = [W, H]): Pixels {
  const data = new Uint8ClampedArray(4 * w * h).fill(255);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1)
      of(((x + 0.5) * W) / w - 0.5, ((y + 0.5) * H) / h - 0.5).forEach((light, c) => {
        data[4 * (y * w + x) + c] = (255 * Math.asinh(s * Math.min(1, light))) / Math.asinh(s);
      });
  return { data, width: w, height: h };
}

/** Sixty stars, somewhere, each as bright as its number says. The camera sees all of them too red and too blue. */
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: 14 + ((i * 97) % (W - 28)),
  y: 14 + ((i * 61) % (H - 28)),
  top: 0.06 + ((i * 7) % 30) / 100,
}));
const [RED, BLUE] = [1.1, 1.35];
const starlight = (x: number, y: number, stars = STARS) =>
  stars.reduce((sum, s) => sum + s.top * Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / 4), 0);
/** The glow of a town, bluer to one side. */
const glow = (x: number): Rgb => [0.005, 0.005, 0.008 + (0.004 * x) / W];
const field =
  (more: (x: number, y: number) => number = () => 0, stars = STARS) =>
  (x: number, y: number): Rgb => {
    const [light, [r, g, b]] = [starlight(x, y, stars) + more(x, y), glow(x)];
    return [r + RED * light, g + light, b + BLUE * light];
  };

/** What it looks like then: in one spot, and on average around it. */
function cleaned(picture: Pixels, look: Partial<Look> = {}, s = 10, found = study(picture, s)) {
  const into = new Uint8ClampedArray(picture.data.length);
  paint(picture, found, { bright: BRIGHT, ...look }, into);
  const at = (x: number, y: number) => [...into.subarray(4 * (y * picture.width + x), 4 * (y * picture.width + x) + 3)];
  const near = (x: number, y: number) => {
    const those = Array.from({ length: 169 }, (_, i) => at(x - 6 + (i % 13), y - 6 + Math.floor(i / 13)));
    return [0, 1, 2].map((c) => those.reduce((sum, rgb) => sum + rgb[c]!, 0) / 169);
  };
  return { at, near, found, all: into };
}
const apart = (rgb: number[]) => Math.max(...rgb) - Math.min(...rgb);

/** Between the stars, all over it. */
const SKY = Array.from(
  { length: 40 },
  (_, i) => [10 + ((i * 83) % (W - 20)), 10 + ((i * 47) % (H - 20))] as const,
).filter(([x, y]) => starlight(x, y) < 1e-4);

describe("a photograph that is cleaned up", () => {
  const picture = drawn(field());

  it("has a sky without colour, whatever colour its glow has", () => {
    // Only as bright as that, and nothing else done to it.
    const { data } = drawn(field(), 50);
    expect(SKY.length).toBeGreaterThan(20);
    const { at } = cleaned(picture, { dark: 0 });
    for (const [x, y] of SKY) {
      expect(apart([...data.subarray(4 * (y * W + x), 4 * (y * W + x) + 3)])).toBeGreaterThan(7);
      expect(apart(at(x, y))).toBeLessThanOrEqual(3);
      expect(Math.min(...at(x, y))).toBeGreaterThan(8);
    }
  });

  it("has white stars, although the camera sees them in some colour", () => {
    const { at, found } = cleaned(picture);
    expect(found.gains[0]).toBeCloseTo(1 / RED, 1);
    expect(found.gains[2]).toBeCloseTo(1 / BLUE, 1);
    for (const { x, y } of STARS.filter(({ top }) => top > 0.1 && top < 0.3)) expect(apart(at(x, y))).toBeLessThan(9);
  });

  it("goes by its stars only where there are enough of them", () => {
    expect(study(drawn(field(() => 0, STARS.slice(0, 15))), 10).gains).toEqual([1, 1, 1]);
  });

  const spots = (of: (x: number, y: number) => number) => STARS.slice(28).reduce((sum, { x, y }) => sum + of(x, y), 0);
  it.each<[string, Rgb, (x: number, y: number) => number]>([
    [
      "the trail of an aircraft",
      [2, 1, 0.6],
      (x, y) => (0.12 + 0.03 * Math.cos((2 * Math.PI * x) / 11)) * Math.exp(-((y - 60 - 0.4 * x) ** 2) / 3),
    ],
    ["what is burnt out", [1, 1, 1], (x, y) => spots((a, b) => 5 * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 4))],
    ["what is too faint", [2, 1, 2], (x, y) => spots((a, b) => 0.02 * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 4))],
    ["a hot pixel", [0, 1, 0], (x, y) => spots((a, b) => (x === a && y === b ? 0.05 : 0))],
  ])("does not take %s for a star", (_, colour, more) => {
    const plain = field(() => 0, STARS.slice(0, 28));
    const [own, all] = [
      plain,
      (x: number, y: number) => plain(x, y).map((v, c) => v + colour[c]! * more(x, y)) as Rgb,
    ].map((of) => study(drawn(of), 10).gains);
    for (const c of [0, 2]) expect(all![c]).toBeCloseTo(own![c]!, 1);
  });

  it("has a black sky at the end of that line, and its stars all the same", () => {
    const { at } = cleaned(picture, { dark: 1 });
    for (const [x, y] of SKY) expect(Math.max(...at(x, y))).toBeLessThanOrEqual(6);
    for (const { x, y, top } of STARS.filter(({ top }) => top > 0.1)) expect(at(x, y)[1]).toBeGreaterThan(255 * top);
  });

  it("begins with a black sky round a small target, and with a grey one round a nebula that fills much of it", () => {
    const blob = (size: number, top: number) => (x: number, y: number) =>
      top * Math.exp(-((x - W / 2) ** 2 + (y - H / 2) ** 2) / (2 * size ** 2));
    expect(cleaned(drawn(field(blob(9, 0.3)))).found.dark).toBe(1);
    const large = drawn(field(blob(60, 0.2)));
    expect(cleaned(large).found.dark).toBe(0);
    // Nobody has said how dark. So its outermost parts are there, and gone once somebody asks for that.
    const [edge, side] = [W / 2 + 130, H / 2];
    expect(cleaned(large).at(edge, side)[1]).toBeGreaterThan(30);
    expect(cleaned(large, { dark: 1 }).at(edge, side)[1]).toBeLessThan(cleaned(large).at(edge, side)[1]! - 15);
  });

  it("leaves white what is burnt out", () => {
    const burnt = drawn(field((x, y) => (Math.hypot(x - 200, y - 200) < 6 ? 2 : 0)));
    expect(cleaned(burnt).at(200, 200)).toEqual([255, 255, 255]);
  });

  it("is as bright as it is asked to be, and its sky stays as it is asked to be", () => {
    const [{ x, y }] = STARS.filter(({ top }) => top < 0.1) as [(typeof STARS)[0]];
    const [low, high] = [cleaned(picture, { bright: 0, dark: 1 }), cleaned(picture, { bright: 1, dark: 1 })];
    expect(high.at(x, y)[1]).toBeGreaterThan(low.at(x, y)[1]! + 60);
    for (const [x, y] of SKY) expect(Math.max(...low.at(x, y))).toBeLessThanOrEqual(3);
  });

  it("comes out the same however bright the console had drawn it", () => {
    const [plain, bright] = [cleaned(picture), cleaned(drawn(field(), 90), {}, 90)];
    for (const { x, y } of STARS)
      for (const c of [0, 1, 2]) expect(Math.abs(plain.at(x, y)[c]! - bright.at(x, y)[c]!)).toBeLessThan(9);
  });

  it("looks the same in half its size, from what is known of the whole", () => {
    const whole = cleaned(picture, { dark: 0.3 });
    const half = cleaned(drawn(field(), 10, [W / 2, H / 2]), { dark: 0.3 }, 10, whole.found);
    for (const [x, y] of SKY)
      for (const c of [0, 1, 2]) expect(Math.abs(whole.at(x, y)[c]! - half.at(x >> 1, y >> 1)[c]!)).toBeLessThan(6);
  });
});

/** So much more or less light in every pixel, and every time the same. */
function grain(much: number) {
  let last = 7;
  const next = () => (last = (last * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648;
  return () => much * (next() + next() - 1);
}
/**
 * A real night, as the telescope sees it: the console has cut the sky to black, and in the middle a roundish glow stands
 * out of that, bluer to one side.
 */
function real(more: (x: number, y: number) => Rgb, [r, g, b]: Rgb = [1, 1, 1]) {
  const any = grain(0.004);
  return drawn((x, y) => {
    const top = 0.001 + 0.011 * (1 - Math.hypot((x - 235) / 200, (y - 165) / 150) ** 4);
    const [light, own] = [starlight(x, y), more(x, y)];
    const all = [0.9 * top + r * light, top + g * light, (1.5 + (0.3 * x) / W) * top + b * light];
    return all.map((v, c) => Math.max(0, v + own[c]! + any())) as Rgb;
  });
}
const blob =
  (x0: number, y0: number, size: number, top: Rgb) =>
  (x: number, y: number): Rgb =>
    top.map((v) => v * Math.exp(-((x - x0) ** 2 + (y - y0) ** 2) / (2 * size ** 2))) as Rgb;

describe("a photograph of a real night", () => {
  /** In the glow and at its edge, and in what is black. */
  const [GLOW, BLACK] = [
    [
      [240, 30],
      [150, 160],
      [330, 160],
      [240, 300],
    ],
    [
      [20, 20],
      [460, 20],
      [460, 160],
      [20, 300],
      [460, 300],
    ],
  ] as [number, number][][];

  it("has nothing left of its glow round a small target", () => {
    const small = real(blob(240, 160, 8, [0.15, 0.15, 0.15]));
    const own = cleaned(small);
    expect(own.found.dark).toBe(1);
    for (const [x, y] of [...GLOW!, ...BLACK!]) expect(Math.max(...own.near(x, y))).toBeLessThan(3.5);
    expect(own.near(240, 160)[1]).toBeGreaterThan(120);
    // What is only its grain are no stars, and these ones are white already.
    for (const gain of own.found.gains) expect(gain).toBeCloseTo(1, 1);
    // In the middle of that line all is gone that is smooth, and at its beginning only the colour.
    const [begin, middle] = [cleaned(small, { bright: 1, dark: 0 }), cleaned(small, { bright: 1, dark: 0.5 })];
    for (const [x, y] of GLOW!) expect(Math.max(...middle.near(x, y))).toBeLessThan(28);
    for (const [x, y] of GLOW!.slice(1, 3)) expect(Math.min(...begin.near(x, y))).toBeGreaterThan(50);
  });

  it("keeps a nebula that stands in the glow, however dark its sky is to be", () => {
    const picture = real(blob(230, 150, 45, [0.32, 0.25, 0.22]));
    const [middle, end] = [cleaned(picture, { dark: 0.5 }), cleaned(picture, { dark: 1 })];
    expect(middle.found.dark).toBe(0);
    expect(middle.near(240, 160)[1]).toBeGreaterThan(155);
    expect(middle.near(150, 160)[1]).toBeGreaterThan(40);
    expect(end.near(240, 160)[1]).toBeGreaterThan(150);
    expect(end.near(150, 160)[1]).toBeGreaterThan(30);
    for (const [x, y] of BLACK!) expect(Math.max(...middle.near(x, y))).toBeLessThan(2);
  });

  it("keeps a nebula in the middle that is as wide as it is faint", () => {
    const own = cleaned(real(blob(240, 160, 30, [0.015, 0.015, 0.015])));
    expect(own.found.dark).toBe(1);
    expect(own.near(240, 160)[1]).toBeGreaterThan(25);
  });

  it("begins with a sky in between where a nebula fills hardly more than a small one does", () => {
    const { dark } = study(real(blob(90, 70, 30, [0.05, 0.05, 0.05])), 10);
    expect(dark).toBeGreaterThan(0.1);
    expect(dark).toBeLessThan(0.9);
  });

  it("gets darker everywhere the further that line goes, and brighter nowhere", () => {
    const picture = real(blob(230, 150, 45, [0.32, 0.25, 0.22]));
    const steps = [0, 0.25, 0.5, 0.75, 1].map((dark) => cleaned(picture, { bright: 1, dark }).all);
    for (const [i, step] of steps.slice(1).entries()) expect(step.findIndex((v, n) => v > steps[i]![n]!)).toBe(-1);
    // And it can be seen.
    expect(steps[0]!.every((v, n) => n % 4 !== 3 || v === 255)).toBe(true);
  });

  it("goes by the stars beside a nebula, and lets those keep some colour that have very much of it", () => {
    const red = real(blob(200, 160, 110, [0.26, 0.12, 0.12]), [RED, 1, BLUE]);
    expect(study(red, 10).gains[2]).toBeCloseTo(1 / BLUE, 1);
    expect(
      study(
        real(() => [0, 0, 0], [2, 1, 1.9]),
        10,
      ).gains,
    ).toEqual([0.8, 1, 0.7]);
  });
});

describe("purple light at one side of it", () => {
  const purple = (x: number): Rgb => {
    const much = 0.04 / (1 + Math.exp((x - 60) / 8));
    return [much, 0.1 * much, 1.2 * much];
  };
  const both = (more: (x: number, y: number) => Rgb) => (x: number, y: number) =>
    more(x, y).map((v, c) => v + purple(x)[c]!) as Rgb;
  /** Through a filter the glow is as strong at the sides as it is in the middle. */
  const filtered = (more: (x: number, y: number) => Rgb) => {
    const any = grain(0.004);
    return drawn((x, y) => {
      const [light, own] = [starlight(x, y), more(x, y)];
      return [0.007, 0.007, 0.008].map((v, c) => Math.max(0, v + light + own[c]! + any())) as Rgb;
    });
  };
  const SIDE = [12, 160] as const;

  it("goes at once, and through a filter the sky begins dark, however large the nebula is", () => {
    const picture = filtered(both(blob(240, 160, 60, [0.05, 0.02, 0.018])));
    const [begin, own] = [cleaned(picture, { dark: 0 }), cleaned(picture)];
    // Beside that light it is grey as well.
    expect(apart(begin.near(...SIDE))).toBeLessThan(15);
    expect(own.found.dark).toBe(1);
    expect(Math.max(...own.near(...SIDE))).toBeLessThan(5);
    expect(own.near(240, 160)[0]).toBeGreaterThan(60);
  });

  it("goes at once without a filter too, and then the faintest of a large nebula stays", () => {
    const own = cleaned(real(both(blob(230, 150, 45, [0.32, 0.25, 0.22]))));
    expect(own.found.dark).toBe(0);
    expect(Math.max(...own.near(...SIDE))).toBeLessThan(15);
    // Round a small target the sky begins dark as it would without that light.
    expect(study(real(both(blob(240, 160, 8, [0.15, 0.15, 0.15]))), 10).dark).toBe(1);
  });

  it("is what tells of a filter, and without it a large nebula keeps its faintest parts", () => {
    expect(study(filtered(blob(240, 160, 60, [0.05, 0.02, 0.018])), 10).dark).toBe(0);
  });

  it("is neither the red of a nebula nor the blue of one", () => {
    const [red, blue] = [blob(70, 160, 40, [0.05, 0.008, 0.02]), blob(70, 160, 40, [0.012, 0.03, 0.045])].map(
      (of) => cleaned(real(of), { dark: 0 }).near(70, 160) as Rgb,
    ) as [Rgb, Rgb];
    expect(red[0]).toBeGreaterThan(80);
    // The little blue that it has is its own.
    expect(red[2] - red[1]).toBeGreaterThan(15);
    expect(blue[2] - blue[1]).toBeGreaterThan(8);
  });
});

describe("the glow of a sky", () => {
  /** Without a star. */
  const bare = (of: (x: number) => number) => drawn((x) => [of(x), of(x), of(x)]);

  it("is found finer than in the whole steps of a JPEG", () => {
    const picture = bare(() => 0);
    // Three pixels of one step for every two of the next.
    for (let i = 0; i < W * H; i += 1)
      picture.data.fill(((i % W) + 2 * Math.floor(i / W)) % 5 < 3 ? 10 : 11, 4 * i, 4 * i + 3);
    const light = (v: number) => Math.sinh((v / 255) * Math.asinh(10)) / 10;
    const [least, most] = [light(10.2), light(10.5)];
    for (const v of study(picture, 10).glow[1]) expect(v > least && v < most).toBe(true);
  });

  it("is taken away in the very place where it was found", () => {
    const slope = (x: number) => 0.22 - (0.2 * x) / W;
    const picture = bare(slope);
    const found = study(picture, 10);
    // As if it had been found to the point, in the middle of each square.
    const glow = found.glow[0].map((_, n) => slope((((n % found.cols) + 0.5) * W) / found.across));
    const { near } = cleaned(picture, { dark: 0.5 }, 10, { ...found, glow: [glow, glow, glow] });
    for (let x = 20; x <= 460; x += 20) expect(near(x, 160)[1]).toBeLessThan(3);
  });
});
