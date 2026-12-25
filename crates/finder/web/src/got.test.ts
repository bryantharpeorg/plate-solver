import { describe, expect, it } from "vitest";
import type { PlanAlert, PlanItem, PlanView } from "./api";
import { allRows, happened, keptOf, leftAt, tonightsRows, type Row } from "./got";
import type { Facts } from "./guide";
import nights from "./test/nights.json";
import { clock } from "./words";

const H = 3600;
/** Nine in the evening. */
const NOW = Date.UTC(2026, 11, 24, 3) / 1000;

const item = (name: string, more: Partial<PlanItem> = {}): PlanItem => ({
  target: name,
  name,
  duration_s: 2 * H,
  keep_subs: true,
  stacked_s: 0,
  stacked_subs: 0,
  runs: 0,
  failures: 0,
  done: false,
  expected_s: 2 * H,
  short: false,
  ...more,
});
/** So many seconds of it in a picture, 20 s a photo. */
const got = (seconds: number, more: Partial<PlanItem> = {}): Partial<PlanItem> => ({
  stacked_s: seconds,
  stacked_subs: seconds / 20,
  runs: 1,
  saved_runs: ["2026-12-24T01-00-00Z-x"],
  ...more,
});
const plan = (items: PlanItem[], more: Partial<PlanView> = {}): PlanView => ({
  state: "ended",
  by: "page",
  items,
  current: null,
  rest: { alt_deg: 45, az_deg: 180 },
  rest_at_end: true,
  next: null,
  night: { end: NOW + 9 * H, sunrise: NOW + 10 * H },
  expected: [],
  disk: { need_bytes: null, free_bytes: null },
  alerts: [],
  message: "",
  ended: { reason: "done", at: NOW - 60, message: "", rested: true },
  ...more,
});
const rows = (p: PlanView) => tonightsRows(p).map((r) => `${r.name}: ${r.words} (${r.state}${r.past ? ", past" : ""})`);
const one = (more: Partial<PlanItem>, list: Partial<PlanView> = {}) => {
  const [row] = tonightsRows(plan([item("M42", more)], list));
  return `${row!.words} (${row!.state})`;
};

describe("what a target has got", () => {
  it("is its time and its photos once it has all of it", () => {
    expect(one(got(2 * H, { done: true }))).toBe("2 h, 360 photos (done)");
    // The console calls a few minutes less all of it as well.
    expect(one(got(2 * H - 240, { done: true }))).toBe("1 h 56 min, 348 photos (done)");
  });

  it("is so much of what it was to have, where it got less", () => {
    expect(one(got(25 * 60))).toBe("25 min of 2 h (ahead)");
    expect(one(got(H, { duration_s: 5400 }))).toBe("1 h of 1 h 30 (ahead)");
    // Not a minute of it.
    expect(one(got(40))).toBe("2 photos of 2 h (ahead)");
    expect(one(got(4000, { duration_s: null, subs: 400 }))).toBe("200 of 400 photos (ahead)");
  });

  it("is all there was where it was to go on until it set", () => {
    const until = (more: Partial<PlanItem>) => got(4 * H, { duration_s: null, until_set: true, ...more });
    expect(one(until({}))).toBe("4 h, 720 photos (done)");
    expect(one(until({}), { ended: { reason: "pushed_away", at: NOW, message: "", rested: false } })).toBe(
      "4 h, 720 photos (ahead)",
    );
  });

  it("is nothing where no picture came of it, however long the console counted", () => {
    // Under cloud its time goes by as well, and the console takes it for done.
    expect(one({ runs: 1, stacked_s: 2 * H, stacked_subs: 0, done: true })).toBe("No picture (none)");
    expect(one({ runs: 2, failures: 1 })).toBe("No picture, tried once (none)");
    expect(one({ runs: 3, failures: 3 })).toBe("No picture, tried 3 times (none)");
    // The power was cut in the middle of it.
    expect(one({ runs: 1, stacked_s: 900, stacked_subs: 45, cut_runs: ["r"] })).toBe("45 photos, not stacked (none)");
    // It never had a turn.
    expect(one({})).toBe("Nothing (ahead)");
  });

  it("is so many of its panels for a mosaic, and all its time together", () => {
    const request = { target: "M31", mosaic: { columns: 3, rows: 1, step_arcmin: 19 }, duration_s: 1200 };
    const mosaics = [{ name: "M31", columns: 3, rows: 1, step_arcmin: 19, panels: [0, 1, 2], request }] as never;
    const panels = (...all: number[]) =>
      all.map((s, i) =>
        item(`M31 ${i}`, {
          duration_s: 1200,
          panel: { mosaic: 0, number: i + 1 },
          ...(s > 0 ? got(s, { done: s >= 1200 }) : {}),
        }),
      );
    expect(rows(plan(panels(1200, 1200, 0), { mosaics }))).toEqual(["M31 mosaic: 2 of 3 panels (ahead, past)"]);
    expect(rows(plan(panels(1200, 1200, 1200), { mosaics }))).toEqual(["M31 mosaic: 3 panels, 1 h (done, past)"]);
    expect(rows(plan(panels(0, 0, 0), { mosaics }))).toEqual(["M31 mosaic: Nothing (ahead, past)"]);
    // Its row leads to its map, and no other's does.
    const [one, other] = tonightsRows(plan([...panels(1200, 0, 0), item("M42")], { mosaics }));
    expect([one!.mosaic, other!.mosaic]).toEqual(["M31", undefined]);
  });
});

describe("a list at work", () => {
  const list = () =>
    plan(
      [
        item("M81"),
        item("M42", got(1200)),
        item("M45", got(2 * H, { done: true })),
        item("M1", { runs: 1, failures: 1 }),
      ],
      {
        state: "running",
        ended: null,
        current: { item: 1, target: "M42", run: "r", stacking_since: NOW - 1200 },
        expected: [
          { item: 1, start: NOW - 1500, stacking_from: NOW - 1200, end: NOW + 6000, until: "share" },
          { item: 0, start: NOW + 6000, stacking_from: NOW + 6240, end: NOW + 13_440, until: "share" },
        ],
      },
    );

  it("says first what is behind, then until when this one goes on, then when the others come", () => {
    expect(rows(list())).toEqual([
      "M45: 2 h, 360 photos (done, past)",
      "M1: No picture, tried once (none, past)",
      `M42: Until ${clock(NOW + 6000)} (now)`,
      expect.stringMatching(/^M81: \d+:\d\d(\s[AP]M)? to \d+:\d\d\s[AP]M \(ahead\)$/),
    ]);
  });

  it("says so where no time is left for one", () => {
    const p = list();
    p.expected.pop();
    expect(rows(p).at(-1)).toBe("M81: No time left (ahead, past)");
  });

  it("begins no earlier than it means to try again while it waits for the clouds", () => {
    const p = { ...list(), state: "paused" as const, current: null, next: { at: NOW + 900 } };
    p.expected = [{ item: 0, start: NOW, stacking_from: NOW + 240, end: NOW + 7440, until: "share" }];
    const from = clock(NOW + 900).replace(/\s?[AP]M/, "");
    expect(rows(p).at(-1)).toMatch(new RegExp(`^M81: ${from}`));
  });
});

describe("what an earlier list of tonight has got", () => {
  const run = (hour: number, name: string) => ({ saved_runs: [`2026-12-24T0${hour}-00-00Z-${name}`] });
  const T = Date.UTC(2026, 11, 24, 6) / 1000;
  const names = (kept: Row[], p: PlanView) => allRows(kept, p).map((r) => `${r.name}: ${r.words}`);
  const before = plan([
    item("M45", got(300, { duration_s: 300, done: true, ...run(1, "M45") })),
    item("M42", got(1800, { ...run(2, "M42") })),
    item("M33"),
  ]);

  it("stays among the night's rows once the list was changed, before all that comes", () => {
    const kept = keptOf([], before, T);
    // M42 goes on in the new one, and M33 has nothing yet.
    const now = plan([item("M42", { duration_s: 5400 }), item("M33")], { state: "ready", ended: null });
    expect(names(kept, now)).toEqual(["M45: 5 min, 15 photos", "M42: No time left", "M33: No time left"]);
    // On the list itself it is said once.
    expect(names(kept, before)).toEqual(names([], before));
    // The next list takes M42 off, and that has got its half hour all the same.
    expect(names(keptOf(kept, now, T), plan([item("M33", got(2 * H, { done: true, ...run(4, "M33") }))]))).toEqual([
      "M45: 5 min, 15 photos",
      "M42: 30 min of 2 h",
      "M33: 2 h, 360 photos",
    ]);
  });

  it("is written down once, and forgotten by the next evening", () => {
    const kept = keptOf([], before, T);
    expect(keptOf(kept, before, T + 60)).toBe(kept);
    expect(keptOf(kept, plan([item("M31")]), T + 20 * H)).toEqual([]);
  });
});

describe("what happened on the way", () => {
  const alert = (kind: string, ago: number, message = ""): PlanAlert => ({ kind, at: NOW - ago, message });
  const PAUSED = "Two runs in a row ended with nothing saved.";
  const TRACK = "Track ended on M35: the run waits for Track. Turn Track on within 10 minutes, or the plan moves on.";
  const FOCUS = "Focus needs you on M81: going on anyway in 5 minutes.";
  const said = (alerts: PlanAlert[], more: Partial<PlanView> = {}) =>
    happened(plan([item("M42"), item("M35"), item("M81")], { alerts, ...more }), NOW).map(
      (h) => `${h.words}, ${h.when}`,
    );

  it("is nothing on a good night", () => {
    expect(said([])).toEqual([]);
    expect(said([alert("plan_ended", 60, "Everything on the list is done.")])).toEqual([]);
  });

  it("is told with its hour, as what was, in the order it came", () => {
    const all = [alert("waiting_for_track", 5 * H, TRACK), alert("focus_pause", 3 * H, FOCUS), alert("restarted", H)];
    expect(said(all)).toEqual([
      `It stopped following M35, ${clock(NOW - 5 * H)}`,
      `Waited at M81's focus check, ${clock(NOW - 3 * H)}`,
      `The computer restarted, ${clock(NOW - H)}`,
    ]);
  });

  it("is told once where it came again and again, with how often and between when", () => {
    const [restarts] = said([alert("restarted", 4 * H), alert("restarted", 3 * H), alert("restarted", 2 * H)]);
    expect(restarts).toMatch(/^The computer restarted 3 times, \d+:\d\d(\s[AP]M)? to \d+:\d\d\s[AP]M$/);
    expect(said([alert("plan_paused", 4 * H, PAUSED), alert("plan_paused", 2 * H, PAUSED)])[0]).toMatch(
      /^2 times two tries without a picture, /,
    );
  });

  it("leaves out the least of it where there is too much", () => {
    const all = [
      alert("focus_pause", 5 * H, FOCUS),
      alert("waiting_for_track", 4 * H, TRACK),
      alert("restarted", 3 * H),
      alert("plan_paused", 2 * H, PAUSED),
    ];
    expect(said(all).map((s) => s.split(",")[0])).toEqual([
      "It stopped following M35",
      "The computer restarted",
      "Two tries without a picture",
    ]);
  });

  it("counts a focus check once that was told to go on and couldn't", () => {
    const again = "Going on anyway on M81 was refused: the camera is busy.";
    expect(said([alert("focus_pause", 2 * H, FOCUS), alert("focus_pause", 2 * H - 300, again)])).toEqual([
      `Waited at M81's focus check, ${clock(NOW - 2 * H)}`,
    ]);
  });

  it("is not what still goes on, for that is said above the list", () => {
    const running = { state: "running", ended: null } as const;
    expect(said([alert("waiting_for_track", 200, TRACK)], running)).toEqual([]);
    expect(said([alert("waiting_for_track", 800, TRACK)], running)).toHaveLength(1);
    expect(said([alert("plan_paused", 2 * H, PAUSED)], { state: "paused", ended: null })).toEqual([]);
    expect(said([alert("plan_paused", 60, PAUSED)], running)).toHaveLength(1);
  });

  it("names a mosaic and not the panel it was at", () => {
    const panel = item("M35 19' E", { panel: { mosaic: 0, number: 1 } });
    const mosaics = [{ name: "M35", columns: 2, rows: 1, step_arcmin: 19, panels: [0, null] }] as never;
    const message = TRACK.replace("M35", "M35 19' E");
    const [first] = happened(plan([panel], { mosaics, alerts: [alert("waiting_for_track", H, message)] }), NOW);
    expect(first!.words).toBe("It stopped following M35");
  });
});

describe("where a list has left the telescope", () => {
  const facts = (cooler: boolean): Facts => {
    const night = structuredClone(nights.runEnded) as unknown as Omit<Facts, "online" | "now">;
    const f: Facts = { plan: null, ...night, online: true, now: NOW };
    f.imaging!.settings!.cooler_on = cooler;
    Object.assign(f.imaging!.settings!, { set_temp_c: -10 });
    f.imaging!.status!.temp_c = cooler ? -10 : 14;
    return f;
  };
  const ended = (reason: string, rested: boolean, more: Partial<PlanView> = {}) =>
    plan([item("M42")], { ended: { reason, at: NOW - 60, message: "", rested }, ...more });
  const CAP = `Cap the tube before ${clock(NOW + 10 * H)}.`;

  it("is put away, and the cooler is off or still on", () => {
    expect(leftAt(facts(false), ended("done", true))).toEqual({
      line: "It has put itself away and the cooler is off.",
      failed: false,
    });
    expect(leftAt(facts(true), ended("done", true)).line).toBe("It has put itself away, but the cooler is still on.");
    // The word that it is off comes a moment after the one that all is over.
    const just = ended("done", true, { ended: { reason: "done", at: NOW - 1, message: "", rested: true } });
    expect(leftAt(facts(true), just).line).toBe("It has put itself away.");
  });

  it("is where it was, and has to be capped by hand before the Sun comes up", () => {
    expect(leftAt(facts(false), ended("pushed_away", false))).toEqual({ line: CAP, failed: false });
    // The console goes on trying, and until it is off this is as true of every other ending.
    expect(leftAt(facts(true), ended("pushed_away", false)).line).toBe(`The cooler is still on. ${CAP}`);
    // Stop switches the cooler off as well, and says nothing of it.
    expect(leftAt(facts(false), ended("stopped", false)).line).toBe(`The cooler is off too. ${CAP}`);
    expect(leftAt(facts(true), ended("stopped", false)).line).toBe(`The cooler is still on. ${CAP}`);
  });

  it("is where it was with its cooler on when the night was ended to leave it there", () => {
    expect(leftAt(facts(true), ended("plan_stopped", false)).line).toBe(`The cooler is still on. ${CAP}`);
    // Nobody has switched off what was off.
    expect(leftAt(facts(false), ended("plan_stopped", false)).line).toBe(CAP);
    // Until the console has said how it is with the cooler, neither is this.
    const just = ended("stopped", false, { ended: { reason: "stopped", at: NOW - 1, message: "", rested: false } });
    expect(leftAt(facts(true), just).line).toBe(CAP);
  });

  it("may have its cooler on where the camera was gone at the end", () => {
    const gone = facts(true);
    Object.assign(gone.imaging!, { settings: null, status: null });
    const due = (rested: boolean) =>
      ended("refused", rested, { ended: { reason: "refused", at: NOW - 60, message: "", rested, cooler_due: true } });
    expect(leftAt(gone, due(true)).line).toBe("It has put itself away, but couldn't switch the cooler off.");
    expect(leftAt(gone, due(false)).line).toBe(`The cooler couldn't be switched off. ${CAP}`);
    expect(leftAt(gone, ended("refused", false)).line).toBe(CAP);
    // Once the camera is back it is seen.
    expect(leftAt(facts(true), due(false)).line).toBe(`The cooler is still on. ${CAP}`);
  });

  it("is where it was because it couldn't get away from there, with why", () => {
    const failed = (why: string): Partial<PlanView> => ({
      alerts: [{ kind: "rest_failed", at: NOW, message: `The rest move failed: ${why}. Cap the tube before sunrise.` }],
    });
    const silent = failed("mount did not answer");
    const words = "It couldn't put itself away. The mount stopped answering.";
    expect(leftAt(facts(false), ended("done", false, silent))).toEqual({ line: `${words} ${CAP}`, failed: true });
    // With the link gone nobody could reach the cooler either.
    expect(leftAt(facts(true), ended("refused", false, silent)).line).toBe(`${words} The cooler is still on. ${CAP}`);
    // Words that nobody at a telescope would understand are left out.
    expect(leftAt(facts(false), ended("done", false, failed("axis 2 limit"))).line).toBe(
      `It couldn't put itself away. ${CAP}`,
    );
  });
});
