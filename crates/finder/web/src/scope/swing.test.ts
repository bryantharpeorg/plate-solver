// Which way round the telescope goes. The mount decides that by its cable, and the page sees it turn.
import { describe, expect, it } from "vitest";
import { toGo, type Facts } from "./guide";
import { goesRound, swung, type Swing } from "./swing";

/** On its way to `to`, with the tube at `az`. */
const at = (az: number, to: number, state = "slewing"): Facts =>
  ({
    now: 0,
    session: {
      goto: { state, correction: 0, destination: { az_deg: to, alt_deg: 40 } },
      mount: { connected: true, moving: true, counted: { az_deg: az, alt_deg: 30 } },
    },
  }) as unknown as Facts;
/** What the page says is left to turn, as the tube comes by each of these. */
const turns = (to: number, ...by: number[]) => {
  let swing: Swing | null = null;
  return by.map((az) => {
    const f = at(((az % 360) + 360) % 360, to);
    swing = swung(swing, f);
    return Math.round(toGo({ ...f, swing })!.turn);
  });
};

describe("the way round to a target", () => {
  it("is the shorter one, for as long as nothing speaks against it", () => {
    expect(turns(90, 10, 11, 20, 60, 88, 90)).toEqual([80, 79, 70, 30, 2, 0]);
    // Over north as well.
    expect(turns(20, 350, 355, 0, 10, 20)).toEqual([30, 25, 20, 10, 0]);
  });

  it("is the longer one as soon as the tube has turned the other way, and counts down from there", () => {
    // 147° to the left is what a map would say. It goes to the right.
    expect(turns(140, 287, 289, 291, 330, 360, 420, 499, 500)).toEqual([-147, -149, 209, 170, 140, 80, 1, 0]);
  });

  it("is not taken for the longer one where it only comes to rest from the other side", () => {
    expect(turns(100, 98, 97, 96, 99, 100)).toEqual([2, 3, 4, 1, 0]);
  });

  it("begins anew with the next move, and small ones on the way to the same place don't count", () => {
    const seen = [287, 300, 340].reduce<Swing | null>((swing, az) => swung(swing, at(az, 140)), null);
    expect(goesRound(seen)).toBe(true);
    expect(goesRound(swung(seen, at(345, 140.4)))).toBe(true);
    expect(goesRound(swung(seen, at(345, 60)))).toBe(false);
    // It has got there, or was stopped.
    expect(swung(seen, at(345, 140, "done"))).toBeNull();
  });
});
