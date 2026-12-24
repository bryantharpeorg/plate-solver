import { describe, expect, it } from "vitest";
import type { ImagingView, StackView } from "../api";
import { asTaken } from "./darks";
import { asAsked, beside, eachLine, fixed, forgotten, isHere, lastSeen, setHere, type Last } from "./each";
import type { Facts } from "./guide";
import nights from "./test/nights.json";

type Name = keyof typeof nights;
type Deep<T> = T extends object ? { [K in keyof T]?: Deep<T[K]> } : T;
/** A recorded night with the camera set to `s` seconds, and whatever else `change` makes of it. */
function facts(name: Name, s: number, change: (f: Facts & { imaging: ImagingView }) => void = () => {}): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now"> & { imaging: ImagingView };
  const f = { ...night, online: true, now: night.session?.time ?? 0 };
  f.imaging.settings!.exposure_ms = s * 1000;
  change(f);
  return f;
}
const taking = (stack: Deep<StackView>) => (f: { imaging: ImagingView }) => void Object.assign(f.imaging.stack!, stack);

describe("the lengths that less and more go through", () => {
  const camera = facts("focused", 1).imaging!.camera!;

  it("begin at half a second, and whoever typed another one comes back to them", () => {
    expect(beside(1, camera)).toEqual({ less: 0.5, more: 2 });
    expect(beside(0.5, camera)).toEqual({ less: undefined, more: 1 });
    expect(beside(12, camera)).toEqual({ less: 10, more: 12.5 });
  });

  it("are no longer and no shorter than the camera can take", () => {
    const small = { ...camera, exposure_ms: { min: 1000, max: 30_000 } };
    expect(beside(1, small).less).toBeUndefined();
    expect(beside(30, small).more).toBeUndefined();
  });
});

describe("what comes of how the camera is set", () => {
  const M42 = { stage: null, target: null };
  const line = (f: Facts, here = true) => eachLine(f, here);
  const would = (s: number) => (f: { imaging: ImagingView }) => void (f.imaging.steering!.would_take_s = s);

  it("is that the sky turns too fast for so long a photo, and one step down that is over", () => {
    expect(line(facts("runEnded", 15, would(7.5)))).toBe("Too long here: it takes 7.5 s each.");
    expect(line(facts("runEnded", 12.5, would(12.5)))).toBeUndefined();
    // Nothing is followed yet, and nobody can know.
    expect(line(facts("focused", 60))).toBeUndefined();
  });

  it("goes by how the sky turns just now where it is only for a few minutes", () => {
    const soon = (s: number, most: number | "no limit") =>
      eachLine(
        facts("runEnded", s, (f) =>
          Object.assign(f.imaging.steering!, { would_take_s: 7.5, longest_exposure_s: most }),
        ),
        true,
        null,
        true,
      );
    // The console halves a length until it fits.
    expect(soon(15, 14)).toBe("Too long here: it takes 7.5 s each.");
    expect(soon(60, 14)).toBe("Too long here: it takes 7.5 s each.");
    expect(soon(12.5, 14)).toBeUndefined();
    expect(soon(60, "no limit")).toBeUndefined();
    // Not even one second would fit, and shorter than that it does not go.
    expect(soon(5, 0.4)).toBe("Too long here: it takes 1.25 s each.");
  });

  it("is told only of the place where the telescope is", () => {
    const f = facts("runEnded", 15, would(7.5));
    expect(isHere(f, M42)).toBe(true);
    expect(isHere(f, { stage: "choose", target: "M42" })).toBe(true);
    expect(isHere(f, { stage: "choose", target: "IC 1805" })).toBe(false);
    expect(isHere(f, { stage: "night", target: null })).toBe(false);
    expect(line(f, false)).toBeUndefined();
  });

  it("is that some go unused where they are shorter than it takes to deal with one", () => {
    expect(line(facts("focused", 0.5))).toBe("So short, it can't use them all.");
    expect(line(facts("focused", 3))).toBe("So short, it can't use them all.");
    expect(line(facts("focused", 5))).toBeUndefined();
  });

  it("is how cold the camera gets, once it has come no nearer for two minutes", () => {
    const cooled = (power: number | null, still: number) => (f: Facts & { imaging: ImagingView }) => {
      Object.assign(f.imaging.settings!, { cooler_on: true, set_temp_c: -20 });
      Object.assign(f.imaging.status!, { temp_c: -8.2, cooler_power: power, set_temp_c: -20 });
      f.chilling = { to: -20, first: [40, f.now - 900], last: [11.8, f.now - still], now: f.now };
    };
    expect(line(facts("focused", 5, cooled(100, 130)))).toBe("At full power it gets no colder than −8 °C.");
    expect(line(facts("focused", 5, cooled(null, 130)))).toBe("It gets no colder than −8 °C.");
    expect(line(facts("focused", 5, cooled(100, 60)))).toBeUndefined();
  });

  it("is which darks are missing, when there is nothing else to say", () => {
    const dark = { kind: "dark", gain: 120, offset: 10, binning: 1, set_temp_c: null, temp_c: 20, made_at: 1 };
    const { camera: c } = facts("focused", 5).imaging!;
    const { model, serial, width, height, bits, bayer } = c!;
    const sensor = { model, serial, width, height, bits, bayer, origin_x: 0, origin_y: 0 };
    const have = (f: { imaging: ImagingView }) =>
      void (f.imaging.calibration = { masters: [{ ...dark, ...sensor, id: "d", exposure_ms: 8000 }] } as never);
    expect(line(facts("focused", 5, have))).toMatch(/^There are no darks for 5 s photos yet\./);
    expect(line(facts("focused", 8, have))).toBeUndefined();
    expect(line(facts("focused", 2, have))).toBe("So short, it can't use them all.");
  });
});

describe("the length and the gain of the last photograph", () => {
  const camera = facts("focused", 1).imaging!.camera!.model;
  const had: Last = { of: "a", exposure_ms: 12_500, gain: 90, camera };
  const id = nights.runStacking.imaging.stack.id;

  it("are kept while its photos come in, whoever asked for it", () => {
    const v = facts("runStacking", 8).imaging!;
    const last = lastSeen(v, had);
    expect(last).toEqual({ of: id, exposure_ms: 8000, gain: 120, camera });
    // One more look brings nothing new, so nothing is written down again.
    expect(lastSeen(v, last)).toBe(last);
  });

  it("are the ones that were asked for where the sky made it take shorter ones", () => {
    const short = taking({ shortened: { asked_s: 15, taken_s: 7.5 } });
    const v = facts("runStacking", 7.5, short).imaging!;
    expect(lastSeen(v, null)?.exposure_ms).toBe(15_000);
    // So it is on the screen, but light and darks go by what is really taken.
    expect(asAsked(v, null).settings?.exposure_ms).toBe(15_000);
    expect(asTaken(asAsked(v, null)).settings?.exposure_ms).toBe(7500);
  });

  it("stay what they were when somebody sets the camera after its end", () => {
    const seen = lastSeen(facts("runStacking", 8).imaging!, null);
    expect(lastSeen(facts("runEnded", 30).imaging!, seen)).toBe(seen);
    // Whoever comes only then learns them from its first photo.
    expect(lastSeen(facts("runEnded", 30).imaging!, null)?.exposure_ms).toBe(1000);
  });

  it("stand for the second that the console begins with, until something is photographed", () => {
    const v = facts("nextNight", 1).imaging!;
    expect(asAsked(v, had).settings).toMatchObject({ exposure_ms: 12_500, gain: 90 });
    expect(asAsked(v, had).ahead).toEqual({ exposure_ms: 12_500, gain: 90 });
    for (const other of [facts("nextNight", 5), facts("runEnded", 1), facts("runStacking", 1)])
      expect(asAsked(other.imaging!, had).ahead).toBeUndefined();
    // Another camera, or a length that this one cannot take.
    expect(asAsked(v, { ...had, camera: "another" }).ahead).toBeUndefined();
    expect(asAsked(v, { ...had, exposure_ms: 1e9, gain: 120 }).ahead).toBeUndefined();
  });

  it("are what a console has forgotten that was switched on again in the middle of a list", () => {
    const seen = { ...had, of: "2026-01-16T02-10-00Z-M42" };
    const again = (more: object = {}): Facts => {
      const f = facts("nextNight", 1, (f) => (f.imaging.unfinished_run = `runs/${seen.of}`));
      return { ...f, plan: { state: "running" } as never, imaging: asAsked(f.imaging!, seen), ...more };
    };
    expect(forgotten(again(), seen)).toBe(true);
    expect(forgotten(again({ plan: null, alone: { state: "running" } }), seen)).toBe(true);
    // Only a phone that has seen that photograph knows how it was taken. It may have been set otherwise since.
    expect(forgotten(again(), had)).toBe(false);
    // Nothing goes on by itself: then it is told with the next order.
    expect(forgotten(again({ plan: { state: "ended" } }), seen)).toBe(false);
    expect(forgotten(again({ imaging: { ...again().imaging, ahead: undefined } }), seen)).toBe(false);
  });

  it("give way to what somebody sets here, even where that is one second", () => {
    const v = facts("nextNight", 1).imaging!;
    expect(asAsked(v, setHere(v, had))).toBe(v);
  });
});

describe("while something has the camera", () => {
  it("says what, and until when", () => {
    expect(fixed(facts("focused", 5))).toBeNull();
    expect(fixed(facts("runStacking", 5))).toMatch(/^They stay like this until M42 is done at \d+:\d\d\s[AP]M\.$/);
    // It has not begun with the photos that count, so nobody knows.
    expect(fixed(facts("runCentring", 5))).toBe("They stay like this until M42 is done.");
    expect(fixed(facts("star", 5))).toBe("They stay like this until you're done focusing.");
  });

  it("goes by the whole list on a night of several", () => {
    const f = facts("runStacking", 5, (f) => {
      f.imaging.run!.by = "plan";
      f.plan = {
        state: "running",
        items: [{ name: "M42" }, { name: "M81" }],
        expected: [
          { item: 0, end: f.now + 600 },
          { item: 1, end: f.now + 7200 },
        ],
      } as never;
    });
    expect(fixed(f)).toMatch(/^They stay like this until tonight's list is done at /);
  });
});
