import { describe, expect, it } from "vitest";
import type { StackView } from "../api";
import { amiss, lastOnes, light, refused, seen, soFar, thrown, waits, type Recent } from "./during";
import { SPOT } from "./framing";
import type { Facts } from "./guide";
import nights from "./test/nights.json";

type Change = (f: Facts) => void;
/** M42 being photographed, well under way: a hundred photos of 20 s, all of them good, and the camera cold. */
function facts(...changes: Change[]): Facts {
  const night = structuredClone(nights.runStacking) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { plan: null, ...night, online: true, now: night.session!.time! };
  const { run, stack, settings, status } = f.imaging!;
  Object.assign(settings!, { exposure_ms: 20_000, cooler_on: true, set_temp_c: -10 });
  Object.assign(status!, { temp_c: -10.2 });
  Object.assign(stack!, { stacked: 100, taken: 100, exposure_s: 2000 });
  Object.assign(run!, { stacking_since: f.now - 2300, subs: { stacked: 100, dropped: {} } });
  run!.focus = { verdict: "good", reading: 3.1, record: 3, unit: "px" };
  f.session!.pointing!.time = f.now;
  for (const change of changes) change(f);
  return f;
}
const lost =
  (dropped: Record<string, number>): Change =>
  (f) => {
    f.imaging!.run!.subs.dropped = dropped;
    Object.assign(f.imaging!.stack!.dropped, dropped);
  };
const said = (...changes: Change[]) => {
  const f = facts(...changes);
  const { line, more, wrong } = soFar(f, f.imaging!.run!);
  return [line, ...more.map((a) => `${a.label} ${a.deed}`), ...(wrong ? ["wrong"] : [])];
};

/** One answer after another of the same stack: what it had each time, all in all. */
function course(...counts: (Partial<StackView["dropped"]> & { kept: number })[]): Recent | null {
  return counts.reduce<Recent | null>((before, { kept, ...dropped }) => {
    const { stack } = facts().imaging!;
    return seen(before, { ...stack!, stacked: kept, dropped: { ...stack!.dropped, ...dropped } });
  }, null);
}
/** Photo by photo: each letter is one of them. */
const NAMES = { s: "soft", n: "not_solved", f: "too_few_stars", w: "not_steady", b: "behind", o: "off_field" };
function photos(row: string): Recent | null {
  const counts = [{ kept: 0 }, ...[...row].map(() => ({ kept: 0 }))] as Record<string, number>[];
  [...row].forEach((c, i) => {
    const why = c === "." ? "kept" : NAMES[c as keyof typeof NAMES];
    counts[i + 1] = { ...counts[i]!, [why]: (counts[i]![why] ?? 0) + 1 };
  });
  return course(...(counts as { kept: number }[]));
}
const recently =
  (row: string): Change =>
  (f) =>
    void (f.recent = photos(row));

describe("photos that were not used", () => {
  it("says how many were thrown away, and why", () => {
    expect(thrown({})).toBe("none thrown away");
    expect(thrown({ soft: 2 })).toBe("2 thrown away (soft)");
    expect(thrown({ soft: 1, not_steady: 4 })).toBe("5 thrown away (mostly telescope moving)");
    expect(thrown({ something_new: 1 })).toBe("1 thrown away (something new)");
  });

  it("doesn't count those the computer had no time for: nothing was wrong with them", () => {
    expect(refused({ behind: 40, unprocessed: 2, soft: 1, settings: 0 })).toEqual([["soft", 1]]);
    expect(thrown({ behind: 40, unprocessed: 2 })).toBe("none thrown away");
  });
});

describe("the last photos", () => {
  it("are the last thirty, whatever came before", () => {
    const recent = photos(`${"s".repeat(50)}${".".repeat(29)}s`)!;
    expect(lastOnes(recent)).toEqual({ of: 30, lost: [["soft", 1]] });
    // It keeps no more than it needs.
    expect(recent.counts).toHaveLength(31);
  });

  it("are all it has seen until there are thirty, and none before ten", () => {
    expect(photos("ssssssss")!.bad).toBe(false);
    expect(photos("ssss......")!.bad).toBe(true);
    expect(lastOnes(photos("ssss......")!)).toEqual({ of: 10, lost: [["soft", 4]] });
  });

  it("count from when the page was opened", () => {
    // An hour of cloud before that is not for now.
    const recent = course({ kept: 50, not_solved: 200 }, { kept: 58, not_solved: 201 }, { kept: 62, not_solved: 201 })!;
    expect(lastOnes(recent)).toEqual({ of: 13, lost: [["not_solved", 1]] });
    expect(recent.bad).toBe(false);
  });

  it("are bad from a third on, and until it is less than a tenth", () => {
    const third = `${".".repeat(20)}${"s".repeat(10)}`;
    expect(photos(third)!.bad).toBe(false);
    expect(photos(`${third}s`)!.bad).toBe(true);
    // Eleven of the last thirty were soft. Eight of those have passed by: three are a tenth of them.
    expect(photos(`${third}s${".".repeat(27)}`)!.bad).toBe(true);
    expect(photos(`${third}s${".".repeat(28)}`)!.bad).toBe(false);
  });

  it("don't count those the computer had no time for", () => {
    expect(photos("b".repeat(40))!.bad).toBe(false);
    expect(lastOnes(photos(`..b.b.sb`)!)).toEqual({ of: 5, lost: [["soft", 1]] });
  });

  it("stay the same while nothing is new, and begin again with another stack", () => {
    const { stack } = facts().imaging!;
    const one = seen(null, stack);
    expect(seen(one, { ...stack!, taken: 101 })).toBe(one);
    const next = seen(photos("ssssssssssss"), { ...stack!, id: "another" })!;
    expect([next.of, next.counts.length, next.bad]).toEqual(["another", 1, false]);
    expect(seen(one, { ...stack!, state: "ended" })).toBe(null);
    expect(seen(one, null)).toBe(null);
  });
});

describe("while all is well", () => {
  it("says how much light there is, and that everything is as it should be", () => {
    expect(said()).toEqual([
      "100 photos, 33 min of light, none thrown away. Focus sharp, tracking steady, camera at −10 °C.",
    ]);
    expect(said(lost({ soft: 2 }))[0]).toBe(
      "100 photos, 33 min of light, 2 thrown away (soft). Tracking steady, camera at −10 °C.",
    );
  });

  it("says that with very short ones it can't use them all, and calls none of those thrown away", () => {
    const short: Change = (f) => {
      f.imaging!.settings!.exposure_ms = 500;
      Object.assign(f.imaging!.stack!, { stacked: 14, exposure_s: 7 });
      f.imaging!.run!.subs.stacked = 14;
    };
    const line = "14 photos, 7 s of light, none thrown away.";
    expect(said(short, lost({ behind: 11 }))).toEqual([`${line} So short, it can't use them all.`]);
    expect(said(short, lost({ behind: 1 }))).toEqual([`${line} Focus sharp, tracking steady, camera at −10 °C.`]);
    // Of longer ones it is the computer that is slow, and nobody at the telescope can help that.
    expect(said(lost({ behind: 40 }))[0]).toMatch(/none thrown away\. Focus sharp/);
  });

  it("says only what it has until there is a photo", () => {
    const none: Change = (f) => {
      Object.assign(f.imaging!.stack!, { stacked: 0, exposure_s: 0 });
      f.imaging!.run!.subs.stacked = 0;
    };
    expect(said(none)).toEqual(["Taking the first photo."]);
    expect(said(none, lost({ soft: 2 }))).toEqual(["No photo kept yet, 2 thrown away (soft)."]);
    expect(said(none, lost({ behind: 2 }))).toEqual(["Taking the first photo."]);
  });

  it("counts light only where there is some", () => {
    expect(light({ exposure_s: 6180 })).toBe("1 h 43 min of light");
    expect([light({ exposure_s: 0 }), light(null)]).toEqual([null, null]);
  });
});

describe("what is wrong while it photographs", () => {
  const got = "100 photos, 33 min of light.";

  it("says what most of the last ones had in common, and what to do", () => {
    const soft = said(recently(`${".".repeat(8)}${"s".repeat(22)}`));
    expect(soft).toEqual([`${got} 22 of the last 30 were soft. Check the focus.`, "Focus again focus.start", "wrong"]);
    const wind = said(recently(`${".".repeat(15)}${"w".repeat(12)}sss`));
    expect(wind).toEqual([`${got} 12 of the last 30 weren't steady. Wind, or a cable?`, "wrong"]);
    expect(said(recently(`${".".repeat(15)}${"o".repeat(15)}`))[0]).toBe(
      `${got} 15 of the last 30 were no use: off target.`,
    );
  });

  it("tells photos that are too short from a cloud by what the finder sees", () => {
    const row = `${".".repeat(8)}${"n".repeat(12)}${"f".repeat(10)}`;
    expect(said(recently(row))).toEqual([
      `${got} 22 of the last 30 had too few stars.`,
      "Longer photos run.longer",
      "wrong",
    ]);
    const cloud: Change = (f) => void (f.session!.pointing!.time -= 90);
    expect(said(recently(row), cloud)).toEqual([`${got} 22 of the last 30 had no stars. Cloud or dew?`, "wrong"]);
  });

  it("ends no night for it: on a list it goes on afterwards", () => {
    const list: Change = (f) => void (f.imaging!.run!.by = "plan");
    expect(said(list, recently("ssssssssssss"))[1]).toBe("Focus again focus.start");
    expect(said(list, recently("ffffffffffff"))[1]).toBe("Change plan.change");
  });

  it("says why no photo is taken, once that has lasted", () => {
    const waiting =
      (seconds: number, pause?: string): Change =>
      (f) => {
        f.imaging!.run!.state = "paused_by_tracker";
        f.waits = f.now - seconds;
        Object.assign(f.imaging!.steering!, { waiting: true, pause });
      };
    expect(said(waiting(15, "reversing"))[0]).toMatch(/none thrown away\. Focus sharp/);
    expect(said(waiting(25, "measuring"))).toEqual([
      `${got} The mount is measuring its gears, once, for a few minutes.`,
      "wrong",
    ]);
    expect(said(waiting(25, "something new"))[0]).toBe(`${got} It waits until the telescope is steady again.`);
  });

  it("knows since when", () => {
    const { run } = facts().imaging!;
    const paused = { ...run!, state: "paused_by_tracker" as const };
    expect([waits(null, paused, 100), waits(80, paused, 100), waits(80, run, 100), waits(80, null, 100)]).toEqual([
      100,
      80,
      null,
      null,
    ]);
  });

  it("says that the stars have grown", () => {
    const grown: Change = (f) => {
      const scale = f.imaging!.focus!.arcsec_per_px!;
      f.imaging!.stack!.focus_median_arcsec = 3.1 * scale * 1.5;
    };
    expect(said(grown)).toEqual([
      `${got} The stars have gone soft since it began.`,
      "Focus again focus.start",
      "wrong",
    ]);
  });

  const begun =
    (seconds: number): Change =>
    (f) =>
      void (f.imaging!.run!.stacking_since = f.now - seconds);

  it("says at the beginning what can't be changed any more, and then lets that be", () => {
    const short: Change = (f) => void (f.imaging!.stack!.shortened = { asked_s: 25, taken_s: 12.5 });
    expect(said(begun(60), short)[0]).toBe(`${got} 12.5 s each, or the corners smear.`);
    expect(said(begun(400), short)[0]).toMatch(/none thrown away\. Focus sharp/);

    const soft: Change = (f) =>
      void (f.imaging!.run!.focus = { verdict: "slightly_soft", reading: 3.94, record: 3, unit: "px" });
    expect(said(begun(60), soft)[0]).toBe(`${got} A little soft, 3.9 px.`);
    expect(said(begun(400), soft)[0]).toMatch(/Focus a little soft/);
  });

  it("says for as long as it lasts that a list has gone on out of focus, and what to do", () => {
    const out =
      (by: "page" | "plan"): Change =>
      (f) =>
        void Object.assign(f.imaging!.run!, {
          by,
          focus: { verdict: "clearly_out", reading: 6.4, record: 3.1, unit: "px" },
        });
    const says = [`${got} Focus is out, 6.4 px.`, "Focus again focus.start"];
    for (const after of [60, 4000]) expect(said(begun(after), out("plan"))).toEqual([...says, "wrong"]);
    // Whoever has gone on with a photograph of their own all the same knows it.
    expect(said(begun(60), out("page"))).toEqual(says);
    expect(said(begun(400), out("page"))[0]).toMatch(/none thrown away\. Focus is out/);
  });

  it("says how far off the middle it began, until it has come in", () => {
    const off =
      (arcsec: number, far?: number): Change =>
      (f) => {
        f.imaging!.run!.centring = { tries: 3, offset_arcsec: 180, tolerance_arcsec: 90 };
        f.imaging!.steering!.last = { time: f.now, east_arcsec: arcsec, north_arcsec: 0 };
        if (far != null) f.imaging!.steering!.far_arcsec = far;
      };
    expect(said(begun(60), off(120))[0]).toBe(`${got} 2′ off the middle. It comes in by itself.`);
    expect(said(begun(60), off(20))[0]).toMatch(/none thrown away/);
    expect(said(begun(60), off(300, 300))[0]).toBe(`${got} 5′ off the middle, and it stays there.`);
    // Of a bare spot there is nothing that ought to be in the middle.
    const spot: Change = (f) => {
      f.imaging!.run!.target.name = SPOT;
      delete f.imaging!.run!.centring;
    };
    expect(said(begun(60), off(300, 300), spot)[0]).toMatch(/none thrown away/);
    // One that began in the middle is steered all the time, and that is nothing to speak of.
    const steered: Change = (f) => {
      f.imaging!.run!.centring = { tries: 1, offset_arcsec: 12, tolerance_arcsec: 90 };
      f.imaging!.steering!.last = { time: f.now, east_arcsec: 40, north_arcsec: 0 };
    };
    expect(said(begun(60), steered)[0]).toMatch(/none thrown away/);
  });

  it("says one thing at a time, the worst", () => {
    const f = facts(begun(60), recently("ssssssssssss"), (f) => {
      f.imaging!.stack!.shortened = { asked_s: 25, taken_s: 12.5 };
      f.waits = f.now - 60;
    });
    expect(amiss(f, f.imaging!.run!)?.line).toBe("12 of the last 12 were soft. Check the focus.");
  });
});
