import { describe, expect, it } from "vitest";
import {
  LANDMARKS,
  lying,
  named,
  overIt,
  pixelOf,
  reach,
  shortOf,
  struck,
  widthOf,
  type Matched,
  type Thing,
} from "./inview";
import { SIGHTS } from "./sky/sights";

/** Three pictures of the simulated finder camera, and what the console said itself of things in them. */
const about = (ra: number, dec: number, north: number): Matched => ({
  ra,
  dec,
  north,
  scale: 29.77968,
  w: 1456,
  h: 1088,
});
const near = {
  andromeda: about(7.773446, 42.375146, 81.179726),
  orion: { ...about(90.613412, -4.991383, 322.549902), scale: 29.780686 },
  bear: { ...about(150.459326, 65.88275, 299.257484), scale: 29.779182 },
};

describe("where things are in the finder's picture", () => {
  it.each<[keyof typeof near, string, number[], number[], number]>([
    ["andromeda", "M31", [559.64, 302.28], [179.15, 70.18], 48.14],
    ["orion", "M42", [1412.29, 86.29], [90.66, 60.44], 323.14],
    // Near the pole north is another way here than in the middle of the picture.
    ["bear", "M81", [424.47, 296.06], [21.79, 11.33], 140.82],
  ])("in %s has %s where the console has it", (which, id, place, axes, angle) => {
    const lies = lying(
      near[which],
      SIGHTS.find((s) => s.id === id)!,
    )!;
    expect(Math.hypot(lies.x - place[0]!, lies.y - place[1]!)).toBeLessThan(0.1);
    expect(lies.axes.map((a) => Math.round(a))).toEqual(axes.map((a) => Math.round(a)));
    expect((lies.angle + 360) % 360).toBeCloseTo(angle, 1);
  });

  it("has nothing of what lies behind it", () => expect(pixelOf(near.orion, 270, 5)).toBeNull());

  it("has the console's own things among the page's, so those are all there are to name", () => {
    const ids = new Set(SIGHTS.map((s) => s.id));
    expect(Array.from({ length: 110 }, (_, i) => `M${i + 1}`).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("knows the brightest stars by their names", () => {
    const [rigel, more] = [LANDMARKS.find((s) => s.id === "Rigel")!, LANDMARKS.map((s) => s.id)];
    expect([rigel.ra, rigel.dec].map(Math.round)).toEqual([79, -8]);
    expect(more).toContain("Betelgeuse");
    // All of these together have a name of their own, and it is one that can be tapped. And this one takes some finding.
    expect(more).not.toContain("Pleiades");
    expect(more).not.toContain("Thuban");
  });
});

const room = { left: 0, top: 70, right: 390, bottom: 400 };
const ring = { x: 195, y: 235, r: 70 };

describe("a line round something", () => {
  it("runs through letters that stand across it, not through those within it or beside it", () => {
    const flat = { x: 100, y: 100, long: 60, thin: 10, lies: 0 };
    const at = (left: number, top: number, wide = 40, tall = 20) =>
      ({ left, top, right: left + wide, bottom: top + tall }) as const;
    const through = (area: ReturnType<typeof at>, lies = 0) => struck(area, { ...flat, lies });
    expect([through(at(150, 90)), through(at(170, 90)), through(at(90, 97, 10, 6))]).toEqual([true, false, false]);
    // Turned upright it has left the first of them, and its tip is in the middle of another.
    expect([through(at(150, 90), 90), through(at(80, 155), 90)]).toEqual([false, true]);
  });
});

describe("the target's own name", () => {
  const on = { ...ring, long: 40, thin: 20, lies: 0 };

  it("stands over it and the ring, and under them where something would lie on it there", () => {
    const over = overIt("M42", on, ring, [], room)!;
    expect(over.bottom).toBeLessThan(ring.y - ring.r);
    const tapped = { x: 215, y: 190, long: 45, thin: 45, lies: 0 };
    expect(struck(over, tapped)).toBe(true);
    const under = [
      overIt("M42", on, ring, [tapped], room)!,
      overIt("M42", { ...on, y: 150 }, { ...ring, y: 150 }, [], room)!,
    ];
    expect(under.map((at) => at.top)).toEqual([ring.y + ring.r + 8, 150 + ring.r + 8]);
  });

  it("goes with it when it has left the ring, and is left to the title where there is no room", () => {
    const { left, right, bottom } = overIt("M42", { ...on, x: 330, y: 330 }, ring, [], room)!;
    expect([(left + right) / 2, bottom]).toEqual([330, 330 - 20 - 6]);
    expect(overIt("M42", on, ring, [], { ...room, top: 160, bottom: 310 })).toBeNull();
  });

  it("stands on the way to it when it lies beyond the edge, clear of its line", () => {
    const [tip, way]: [number, number][] = [
      [370, 380],
      [0.6, 0.8],
    ];
    const words = ([x, y]: [number, number]) => ({ left: x - 17, right: x + 17, top: y - 9, bottom: y + 9 });
    const first = shortOf(tip!, way!, 34, []);
    // So much of it is in the picture that its line runs through there.
    const large = { x: tip![0] + 36, y: tip![1] + 48, long: 100, thin: 100, lies: 0 };
    expect(struck(words(first), large)).toBe(true);
    const at = shortOf(tip!, way!, 34, [large]);
    expect(struck(words(at), large)).toBe(false);
    expect(at[0]).toBeLessThan(first[0]);
    expect(at[1]).toBeLessThan(first[1]);
  });
});

describe("the names in the view", () => {
  const names = (things: Thing[], was: ReturnType<typeof named> = [], more = {}) =>
    named(things, was, 3, { room, ring, size: 15, taken: [], ...more });
  const thing = (id: string, x: number, y: number, look = 1): Thing => ({ id, x, y, look });
  const ids = (list: { id: string }[]) => list.map((n) => n.id);

  it("are those of the best three", () => {
    const five = [thing("M1", 40, 100), thing("M2", 40, 160, 2), thing("M3", 40, 220, 3), thing("M4", 40, 280, 2)];
    expect(ids(names([...five, thing("M5", 40, 340)]))).toEqual(["M3", "M2", "M4"]);
  });

  it("stay until their thing leaves the view, and on their side of it", () => {
    const first = names([thing("M1", 330, 200)]);
    expect(first[0]!.side).toBe("right");
    // It has drifted: there would be room on the other side too, and something better has come in.
    const more = [thing("M2", 60, 100, 3), thing("M3", 60, 160, 3), thing("M4", 60, 220, 3)];
    expect(ids(names([thing("M1", 340, 200), ...more], first))).toContain("M1");
    const left = names([thing("M1", 370, 200)]);
    expect([names([thing("M1", 345, 200)], left), names([thing("M1", 345, 200)])].map(([n]) => n!.side)).toEqual([
      "left",
      "right",
    ]);
    expect(names([thing("M1", 392, 200)], first)).toEqual([]);
  });

  it("look for their best side again once somebody has moved the view", () => {
    expect(names([thing("M1", 60, 300)], names([thing("M1", 370, 200)]))[0]!.side).toBe("right");
  });

  it("lie on nothing: not on each other, on the target's name, or across a line where that can be helped", () => {
    const [one, two] = names([thing("NGC 1977", 200, 100, 2), thing("NGC 1980", 204, 104)]) as never[];
    expect([one, two]).toEqual([expect.objectContaining({ id: "NGC 1977" }), undefined]);
    const own = { left: 100, right: 300, top: 180, bottom: 280 };
    expect(names([thing("M43", 200, 230)], [], { taken: [own] })).toEqual([]);
    // Beside it to the right the ring's line would run through the letters.
    expect(names([thing("M43", 254, 235)])[0]!.side).toBe("left");
    // And beside this one through the cross in the middle of the ring.
    expect(names([thing("M43", 172, 235)])[0]!.side).toBe("left");
    // Here it would be in the way of the target's outline, or of that of what was tapped.
    const outlines = [{ x: 60, y: 240, long: 60, thin: 60, lies: 0 }];
    expect(names([thing("M1", 100, 200)], [], { outlines })[0]!.side).toBe("left");
    // What can't be told from the target itself has no name of its own.
    expect(names([thing("M43", 200, 230)], [], { target: [206, 236] })).toEqual([]);
  });

  it("stand at a corner of their mark where there is a line on every side of it", () =>
    expect(names([thing("Vega", ring.x, ring.y)])[0]!.side).toBe("above right"));

  it("are left out where they only help and would lie on a line", () => {
    const small = { ring: { x: 330, y: 235, r: 40 } };
    const star = [thing("Mirach", 370, 235, 0)];
    expect([ids(names(star, [], small)), ids(names(star, [], { ...small, clear: true }))]).toEqual([["Mirach"], []]);
  });

  it("can each be found by a finger", () => {
    const [it_] = names([thing("M43", 60, 200)]);
    const { left, top, right, bottom } = reach(it_!);
    expect(Math.min(right - left, bottom - top)).toBeGreaterThanOrEqual(44);
    // The mark and all of the name are in it.
    expect(left).toBeLessThanOrEqual(56);
    expect(right).toBeGreaterThanOrEqual(it_!.words.left + widthOf("M43", 15));
  });
});
