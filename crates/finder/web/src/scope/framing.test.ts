// The telescope is sent wherever these sums say, on somebody's telescope and at night. The places in here come from
// astropy's plane on the sky and from the console's own published numbers, not from the code under test.
import { describe, expect, it } from "vitest";
import type { Target } from "../api";
import {
  asFramed,
  countedFrom,
  dragged,
  framed,
  framing,
  named,
  onPhoto,
  onScreen,
  placeFor,
  plainly,
  toMiddle,
  writtenOut,
  type Match,
  type Spot,
} from "./framing";

const M42: Spot = { ra_deg: 83.81867, dec_deg: -5.38967 };
const NGC_188: Spot = { ra_deg: 11.86471, dec_deg: 85.26964 };
const at = (ra_deg: number, dec_deg: number, cd_deg: number[][]): Match => ({ ra_deg, dec_deg, cd_deg });

/** How far two places are from each other, in arcseconds. */
function off(a: Spot, b: Spot): number {
  const [r, turn] = [Math.PI / 180, ((a.ra_deg - b.ra_deg + 540) % 360) - 180];
  return Math.hypot(turn * Math.cos(a.dec_deg * r), a.dec_deg - b.dec_deg) * 3600;
}

const PLAIN = at(83.82029, -5.38881, [
  [-0.00061, -3e-5],
  [3e-5, -0.00061],
]);

describe("the place that was dragged to the middle", () => {
  // Pixels of the photo from its middle, right and down, and where that is.
  it.each<[string, Match, [number, number], [number, number]]>([
    ["with north at the top", PLAIN, [200, -100], [83.700775, -5.321799]],
    ["on the other side", PLAIN, [-170.5, 57.6], [83.923028, -5.429052]],
    [
      "with the camera turned by 141°",
      at(83.8202, -5.3901, [
        [0.0004706051, -0.0003810885],
        [0.0003810885, 0.0004706051],
      ]),
      [171, 58],
      [83.878821, -5.297636],
    ],
    [
      "in a mirror",
      at(83.8202, -5.3901, [
        [-0.0004706051, -0.0003810885],
        [-0.0003810885, 0.0004706051],
      ]),
      [171, 58],
      [83.717162, -5.427962],
    ],
    [
      "high up",
      at(40.5312, 42.7614, [
        [-0.0004836182, -0.0003644324],
        [0.0003644324, -0.0004836182],
      ]),
      [-300, 210],
      [40.624258, 42.550474],
    ],
    [
      "near the pole",
      at(11.9, 85.2, [
        [0.0002071122, 0.0005690361],
        [-0.0005690361, 0.0002071122],
      ]),
      [400, 250],
      [14.493504, 85.019088],
    ],
    [
      "over the place where the hours begin",
      at(359.95, 10, [
        [-0.0006055556, 0],
        [0, -0.0006055556],
      ]),
      [-400, 0],
      [0.195957, 9.99991],
    ],
  ])("%s", (_, match, [x, y], [ra_deg, dec_deg]) => {
    const place = { ra_deg, dec_deg };
    // Whoever wants that place in the middle pulls it there: the picture goes the other way.
    expect(off(dragged(match, [-x, -y]), place)).toBeLessThan(0.05);
    // And somebody who has the place, and no finger on the picture, finds the way there.
    const [right, down] = toMiddle(match, place);
    expect(Math.hypot(right + x, down + y)).toBeLessThan(0.05);
  });

  it("is where the photo points when nothing was dragged", () => {
    expect(off(dragged(PLAIN, [0, 0]), PLAIN)).toBeLessThan(0.001);
  });
});

describe("a finger on a photo", () => {
  it("moves it by as many of its own pixels as the screen shows it smaller", () => {
    const lie = { scale: 0.4, turned: false };
    expect(onPhoto([40, -20], lie)).toEqual([100, -50]);
    expect(onScreen([100, -50], lie)).toEqual([40, -20]);
  });

  it("goes along the other side of one that lies on its side", () => {
    // Turned to the right, its top is on the right of the screen: its own right is down there, and its own down is left.
    const lie = { scale: 0.4, turned: true };
    expect(onPhoto([0, 40], lie)).toEqual([100, -0]);
    expect(onPhoto([-40, 0], lie)).toEqual([0, 100]);
    expect(onScreen([100, 0], lie)).toEqual([-0, 40]);
    expect(onScreen(onPhoto([31, -17], lie), lie)).toEqual([31, -17]);
  });
});

describe("the console's name for a place", () => {
  it.each<[string, Spot, Spot, string]>([
    ["M42", M42, { ra_deg: 83.2498, dec_deg: -5.05609 }, "M42 34' W 20' N"],
    ["M42", M42, { ra_deg: 83.714884, dec_deg: -5.354661 }, "M42 6.2' W 2.1' N"],
    ["M42", M42, { ra_deg: 83.700775, dec_deg: -5.321799 }, "M42 7' W 4.1' N"],
    ["M42", M42, { ra_deg: 83.923028, dec_deg: -5.429052 }, "M42 6.2' E 2.4' S"],
    // One of the two that is nothing is left out.
    ["M42", M42, { ra_deg: 84.32089, dec_deg: -5.38946 }, "M42 30' E"],
    ["M42", M42, { ra_deg: 83.81867, dec_deg: -4.83967 }, "M42 33' N"],
    ["NGC 188", NGC_188, { ra_deg: 26.8806, dec_deg: 86.13815 }, "NGC 188 60' E 60' N"],
    // Over the pole, and still north of it.
    ["NGC 188", NGC_188, { ra_deg: 191.86471, dec_deg: 89.73036 }, "NGC 188 300' N"],
  ])("beside %s: %#", (of, from, to, name) => expect(named(of, from, to)).toBe(name));

  it("is the target's own where nothing is left of the distance", () => {
    expect(named("M42", M42, { ra_deg: 83.81868, dec_deg: -5.38966 })).toBe("M42");
  });

  it("is none beyond ten degrees, where the console takes none", () => {
    expect(named("M42", M42, { ra_deg: 83.81867, dec_deg: 4.5 })).toBe("M42 593.4' N");
    expect(named("M42", M42, { ra_deg: 83.81867, dec_deg: 4.7 })).toBeNull();
    expect(named("M42", M42, { ra_deg: 263.8, dec_deg: 5.4 })).toBeNull();
  });

  it.each<[Spot, string]>([
    [{ ra_deg: 83.65, dec_deg: -5.307778 }, "05h34m36.0s -05d18m28s"],
    [{ ra_deg: 83.65, dec_deg: 5.307778 }, "05h34m36.0s +05d18m28s"],
    // Rounded up to a whole turn it is the beginning again, and so little south that nothing is left is no minus.
    [{ ra_deg: 359.99999, dec_deg: -0.0001 }, "00h00m00.0s +00d00m00s"],
    [{ ra_deg: 10.6847, dec_deg: 41.26875 }, "00h42m44.3s +41d16m08s"],
  ])("written out: %#", (spot, name) => expect(writtenOut(spot)).toBe(name));
});

describe("whose place it is", () => {
  it.each<[string, string | null, number, number]>([
    ["M42 6.2' W 2.1' N", "M42", -6.2, 2.1],
    ["M42 30' E", "M42", 30, 0],
    ["NGC 281 5' W", "NGC 281", -5, 0],
    ["NGC 188 300' N", "NGC 188", 0, 300],
    ["C 49 12' W 80.5' S", "C 49", -12, -80.5],
    // The names of folders keep no marks, and here each lost one is a gap.
    ["M42 6 2  W 2 1  N", "M42", -6.2, 2.1],
    ["M42 33  N", "M42", 0, 33],
    ["NGC 281 5  W", "NGC 281", -5, 0],
    ["NGC 281 5 5  W 40  S", "NGC 281", -5.5, -40],
    // Beside nothing: written out, the same as a folder, and held where the telescope was let go.
    ["05h34m36.0s -05d18m28s", null, 0, 0],
    ["05h34m36 0s  05d18m28s", null, 0, 0],
    ["here", null, 0, 0],
  ])("%s", (name, of, east, north) => expect(framed(name)).toEqual({ of, east, north }));

  it.each(["M42", "NGC 281", "NGC 281 2", "Jupiter", "C 49", "Orion Nebula", "Sh2 155", "IC 1805"])(
    "%s is a target itself",
    (name) => expect(framed(name)).toBeNull(),
  );

  it("is called by the target's name, and a place beside nothing is this spot", () => {
    expect(plainly("M42 6.2' W 2.1' N")).toBe("M42");
    expect(plainly("NGC 281 5  W")).toBe("NGC 281");
    expect(plainly("05h34m36.0s -05d18m28s")).toBe("this spot");
    expect(plainly("Jupiter")).toBe("Jupiter");
  });
});

describe("where the telescope is sent for it", () => {
  const target = (id: string, { ra_deg, dec_deg }: Spot, more: Partial<Target> = {}) =>
    ({ id, messier: null, ra_deg, dec_deg, ...more }) as Target;
  const there: Spot = { ra_deg: 83.923028, dec_deg: -5.429052 };

  it("counts from the target", () => {
    expect(placeFor(target("NGC 1976", M42, { messier: "M42" }), there)).toBe("M42 6.2' E 2.4' S");
    expect(placeFor(target("NGC 188", NGC_188), { ra_deg: 26.8806, dec_deg: 86.13815 })).toBe("NGC 188 60' E 60' N");
  });

  it("counts from the target a second time too, not from where it was framed before", () => {
    const before = target("M42 6.2' W 2.1' N", { ra_deg: 83.714884, dec_deg: -5.354661 });
    expect(placeFor(before, there)).toBe("M42 6.2' E 2.4' S");
    expect(placeFor(before, M42)).toBe("M42");
    const north = target("NGC 188 60' E 60' N", { ra_deg: 26.8806, dec_deg: 86.13815 });
    expect(placeFor(north, { ra_deg: 191.86471, dec_deg: 89.73036 })).toBe("NGC 188 300' N");
  });

  it("finds the target again from any place beside it, unless the pole is nearer", () => {
    const framedBy = (east: number, north: number) => ({ of: "M42", east, north });
    expect(off(countedFrom(framedBy(-34, 20), { ra_deg: 83.2498, dec_deg: -5.05609 })!, M42)).toBeLessThan(0.1);
    expect(off(countedFrom(framedBy(60, 60), { ra_deg: 26.8806, dec_deg: 86.13815 })!, NGC_188)).toBeLessThan(0.1);
    // Five degrees north of NGC 188 is beyond the pole. A place on the other side of it has the same five degrees.
    const beyond: Spot = { ra_deg: 191.86471, dec_deg: 89.73036 };
    expect(countedFrom(framedBy(0, 300), beyond)).toBeNull();
    expect(placeFor(target("NGC 188 300' N", beyond), { ra_deg: 11.9, dec_deg: 89.9 })).toBe("00h47m36.0s +89d54m00s");
  });

  it("writes the place out where the console counts from nothing", () => {
    const spot: Spot = { ra_deg: 83.65, dec_deg: -5.307778 };
    for (const from of [
      null,
      target("05h34m12.0s -05d10m00s", { ra_deg: 83.55, dec_deg: -5.166667 }),
      target("Jupiter", { ra_deg: 83.6, dec_deg: -5.2 }, { body: "Jupiter" }),
    ]) {
      expect(placeFor(from, spot)).toBe("05h34m36.0s -05d18m28s");
    }
  });
});

describe("tonight's framing", () => {
  const night = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).getTime() / 1000;
  const FRAMED = "M42 6.2' W 2.1' N";

  it("leads to the target as it was framed, until morning", () => {
    const kept = framing({}, FRAMED, night(22, 21));
    expect(asFramed(kept, "M42", night(23, 4))).toBe(FRAMED);
    expect(asFramed(kept, "M31", night(23, 4))).toBeNull();
    expect(asFramed(kept, "M42", night(23, 19))).toBeNull();
  });

  it("keeps one for each target, the last, and in the middle again is one too", () => {
    const first = framing(framing({}, "NGC 281 5' W", night(21, 21)), FRAMED, night(22, 21));
    expect(Object.keys(first)).toEqual(["M42"]);
    const again = framing(framing(first, "M31 12' E", night(22, 22)), "M42", night(22, 23));
    expect(asFramed(again, "M42", night(22, 23))).toBe("M42");
    expect(asFramed(again, "M31", night(22, 23))).toBe("M31 12' E");
    // A place beside nothing belongs to no target.
    expect(framing(first, "05h34m36.0s -05d18m28s", night(22, 23))).toEqual(first);
  });
});
