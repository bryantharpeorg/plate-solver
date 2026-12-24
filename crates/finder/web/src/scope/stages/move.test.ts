// The map of the way there: both ends in sight, and the name of the place it is going to clear of it all.
import { describe, expect, it } from "vitest";
import type { Night } from "../console";
import type { Box } from "../look/edge";
import { project } from "../sky/map";
import nights from "../test/nights.json";
import { follow, goal, lookFor, moveSlots } from "./Move";

const boxes: [string, Box][] = [
  ["a phone", { w: 390, h: 580, strip: 30, m: 18, wide: false, beside: false }],
  ["a small phone", { w: 360, h: 400, strip: 30, m: 18, wide: false, beside: false }],
  ["a phone on its side", { w: 490, h: 340, strip: 30, m: 18, wide: false, beside: true }],
  ["a laptop", { w: 980, h: 860, strip: 40, m: 28, wide: true, beside: true }],
];
/** From anywhere, at rest included, to anywhere: the console takes no target under 15° unless it is told to. */
const ways = [-178, -90, -40, -12, 0, 12, 40, 90, 178].flatMap((swing) =>
  [2, 15, 35, 60, 75, 85].flatMap((low) =>
    [10, 15, 35, 60, 75, 89].map((high) => ({ from: { az: 180 - swing, alt: low }, to: { az: 180, alt: high } })),
  ),
);
const said = (c: (typeof ways)[number]) => `from ${c.from.alt}° up, ${180 - c.from.az}° round, to ${c.to.alt}° up`;

describe.each(boxes)("on %s", (_, box) => {
  const big = box.wide ? 1.5 : 1;
  const steps = box.wide ? 82 : 72;

  it("both ends are in the window, clear of the steps, however high or far apart", () => {
    const lost = ways.filter((c) =>
      [c.from, c.to].some(({ az, alt }) => {
        const [x, y] = project(az, alt, lookFor(c, box));
        return x < 16 * big || x > box.w - 16 * big || y < steps + 16 * big || y > box.h;
      }),
    );
    expect(lost.map(said)).toEqual([]);
  });

  it.each(["M42", "Jupiter", "NGC 7000"])("%s is written in the window and off the way there", (name) => {
    const wrong = ways.filter((c) => {
      const look = lookFor(c, box);
      const { x, y, words } = goal(c, look, box, name);
      if (words.left < 0 || words.right > box.w || words.top < steps || words.bottom > box.h) return true;
      // A move that is all but over has its dots under the ring.
      return Array.from({ length: 101 }, (_, i) => i / 100).some((part) => {
        const at = [c.from.az + (180 - c.from.az) * part, c.from.alt + (c.to.alt - c.from.alt) * part] as const;
        const [X, Y] = project(...at, look);
        const off = Math.hypot(
          Math.max(words.left - X, 0, X - words.right),
          Math.max(words.top - Y, 0, Y - words.bottom),
        );
        return off < 1.5 * big && Math.hypot(X - x, Y - y) > 14 * big;
      });
    });
    expect(wrong.map(said)).toEqual([]);
  });

  // As wide as they come out on a phone in red light, where the type is larger and heavier than by daylight.
  it.each([
    ["M8", 27],
    ["M31", 38],
    ["M101", 49],
    ["NGC 2024", 90],
    ["The Moon", 87],
  ])("%s has room for all of its letters", (name, wide) => {
    const [way] = ways as [(typeof ways)[number]];
    const { left, right } = goal(way, lookFor(way, box), box, name).words;
    expect(right - left).toBeGreaterThanOrEqual(wide);
  });
});

describe("the way there", () => {
  it("begins where the telescope sets out, also for a place close to the last one", () => {
    const from = (target_id: string, az_deg: number) => {
      const goto = { state: "slewing", target_id, destination: { alt_deg: 30, az_deg: 120 } };
      const session = { goto, mount: { counted: { alt_deg: 30, az_deg } } };
      return follow({ now: 1_765_800_000, session } as unknown as Night)?.from.az;
    };
    expect([from("NGC 1976", 80), from("NGC 1976", 100), from("M42 60' N", 119)]).toEqual([80, 80, 119]);
  });

  it("is drawn the way it goes, though that may be the longer one", () => {
    const at = (az_deg: number, turned: number) => {
      const goto = { state: "slewing", target_id: "Mel 22", destination: { alt_deg: 50, az_deg: 40 } };
      const session = { goto, mount: { counted: { alt_deg: 50, az_deg }, moving: true } };
      const swing = { to: 40, short: 160, at: az_deg, turned };
      return { now: 1000 + Math.abs(turned), session, swing } as unknown as Night;
    };
    const wide = (n: Night) => Math.round(follow(n)!.far.turn);
    // It is 160° to the right, and the cable has it go to the left.
    expect(wide(at(240, 0))).toBe(160);
    expect(wide(at(200, -40))).toBe(-200);
  });

  it("counts down to the landing, and not how long it looks at the stars after that", () => {
    const line = (name: "going" | "solving", after: number) => {
      const n = {
        ...structuredClone(nights[name]),
        online: true,
        paired: true,
        now: nights.going.session.time + after,
      };
      return moveSlots(n as unknown as Night).view.line;
    };
    line("going", 0);
    expect(line("solving", 60)).toBe("About 3 s left.");
    expect(line("solving", 62)).toBe("About 1 s left.");
    expect(line("solving", 90)).toBeUndefined();
  });

  it("begins anew where it was stopped and goes on: the pause says nothing of its pace", () => {
    const since = (now: number, az_deg: number, on = true) => {
      const destination = { alt_deg: 60, az_deg: 120 };
      const goto = { state: on ? "slewing" : "halted", target_id: "NGC 224", ...(on && { destination }) };
      return follow({ now, session: { goto, mount: { counted: { alt_deg: 30, az_deg } } } } as unknown as Night)?.since;
    };
    const seen = [since(100, 20), since(105, 24), since(106, 25, false), since(140, 25), since(141, 26)];
    expect(seen).toEqual([100, 100, undefined, 140, 140]);
  });
});
