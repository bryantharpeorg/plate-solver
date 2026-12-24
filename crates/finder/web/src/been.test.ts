// What the telescope has been on tonight, as this phone has seen it.
import { describe, expect, it } from "vitest";
import { beenOn, seenTonight, type Been } from "./been";
import type { Facts } from "./guide";

const T = 1_797_996_000;
const HOUR = 3600;
const on = (messier: string, now = T, edit: (f: Facts) => void = () => {}): Facts => {
  const target = { id: `NGC ${messier}`, messier };
  const f = { now, toward: null, session: { target, track: { wanted: true, state: "tracking", target } } };
  edit(f as unknown as Facts);
  return f as unknown as Facts;
};

describe("what the telescope has been on tonight", () => {
  it("is what it follows, under the name that the list has for it", () => {
    const been = beenOn(beenOn({}, on("M42")), on("M45", T + 60));
    expect(been).toEqual({ M42: T, M45: T + 60 });
    expect([seenTonight(been, "M42", T + HOUR), seenTonight(been, "M31", T + HOUR)]).toEqual([true, false]);
  });

  it("is not what was only chosen, nor a spot that has no name", () => {
    const off = on("M42", T, (f) => (f.session!.track = { wanted: false, state: "off" }));
    const spot = on("M42", T, (f) => (f.session!.track!.target = { id: "here" } as never));
    const been: Been = {};
    expect([beenOn(been, off), beenOn(been, spot)]).toEqual([{}, {}]);
  });

  it("is what it was pushed to on a night without motors", () => {
    const byHand = (edit?: (f: Facts) => void) =>
      on("M42", T, (f) => {
        f.session!.track = { wanted: false, state: "off" };
        f.setup = { steps: [{ id: "first_solve", state: "done", note: "Push-to only" }] } as never;
        edit?.(f);
      });
    expect(beenOn({}, byHand())).toEqual({});
    expect(
      beenOn(
        {},
        byHand((f) => (f.toward = { id: "NGC M42", at: T })),
      ),
    ).toEqual({ M42: T });
  });

  it("is kept anew only now and then, and forgotten by the next evening", () => {
    const been = beenOn({}, on("M42"));
    expect(beenOn(been, on("M42", T + 60))).toBe(been);
    expect(beenOn(been, on("M42", T + 700))).toEqual({ M42: T + 700 });
    expect(seenTonight(been, "M42", T + 24 * HOUR)).toBe(false);
    expect(beenOn(been, on("M45", T + 24 * HOUR))).toEqual({ M45: T + 24 * HOUR });
  });
});
