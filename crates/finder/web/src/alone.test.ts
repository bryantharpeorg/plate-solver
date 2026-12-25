import { describe, expect, it } from "vitest";
import type { ImagingRun, ImagingView, PlanItem, PlanView } from "./api";
import { asOne, inTheWay, usually, wanted } from "./alone";
import { justEnded, lead, moving, planOver, progress, shootView, stageNow, type Facts } from "./guide";
import nights from "./test/nights.json";
import { clock } from "./words";

type Night = Facts & { imaging: ImagingView; session: NonNullable<Facts["session"]> };
/** What the console says of a list with M42 on it and nothing else, and of its photograph, which is `run`. */
interface Told {
  plan: PlanView;
  item: PlanItem;
  run: ImagingRun;
  f: Night;
}
const H = 3600;

/** That list `minutes` after it was begun, as `change` makes it, and then as the page has it. */
function alone(name: "runStacking" | "runEnded", state: PlanView["state"], change: (told: Told) => void = () => {}) {
  const night = structuredClone(nights[name]) as unknown as Omit<Night, "online" | "now">;
  const now = night.session.time!;
  const f = { ...night, online: true, now } as Night;
  const run = f.imaging.run!;
  const [from, end] = [run.stacking_since!, now + 2 * H];
  Object.assign(run, { by: "plan", settings: { subs: null, duration_s: 12 * H, keep_subs: true } });
  run.limit_at = from + 12 * H;
  const item: PlanItem = {
    target: "M42",
    name: "M42",
    until_set: true,
    keep_subs: true,
    stacked_s: 60,
    stacked_subs: run.subs.stacked,
    runs: 0,
    failures: 0,
    done: false,
    expected_s: end - from,
    short: false,
  };
  const plan: PlanView = {
    state,
    by: "page",
    items: [item],
    current: { item: 0, target: "M42", run: run.id, stacking_since: from },
    rest: { alt_deg: 16, az_deg: 0 },
    rest_at_end: true,
    next: null,
    night: { end: now + 9 * H, sunrise: now + 10 * H },
    expected: [{ item: 0, start: from - 60, stacking_from: from, end, until: "set" }],
    disk: { need_bytes: null, free_bytes: null },
    alerts: [],
    message: "",
    ended: null,
  };
  change({ plan, item, run, f });
  return Object.assign(f, asOne(f, plan)) as Night;
}
/** Its photograph is over, and the list isn't yet, or `state` is what it does then. */
const between = (state: PlanView["state"], change: (told: Told) => void = () => {}) =>
  alone("runEnded", state, (told) => {
    Object.assign(told.item, { runs: 1, saved_runs: [told.run.id] });
    told.plan.current = null;
    change(told);
  });
/** All of it is over. */
const over = (reason: string, change: (told: Told) => void = () => {}) =>
  between("ended", (told) => {
    const { plan, f } = told;
    Object.assign(plan, { expected: [], ended: { reason, at: f.now - 60, message: "", rested: true } });
    // At its end it lets go of the sky, and the cooler is off.
    f.session.track = { ...f.session.track!, wanted: false, state: "off" };
    f.imaging.settings!.cooler_on = false;
    change(told);
  });
/** What the page says and offers. */
const says = (f: Facts) => {
  const { title, line, main, more } = shootView(f);
  return [title, line ?? "", ...(main != null ? [main] : []), ...more].map((w) =>
    typeof w === "string" ? w : w.label,
  );
};

describe("a list of one", () => {
  it("is a photograph like any other while it is at work", () => {
    const f = alone("runStacking", "running");
    expect(f).toMatchObject({ plan: null, imaging: { run: { state: "stacking", by: "page" }, ran: { by: "plan" } } });
    expect(says(f)).toEqual([
      "2 h left",
      "5 photos, 5 s of light, none thrown away. Tracking steady, camera not cooled.",
      "End and save",
    ]);
    // The console gives it twelve hours. It ends when the target is low, and only the list knows when.
    expect(progress(f, f.imaging.run!)).toMatchObject({ endsAt: f.now + 2 * H });
    const early = alone("runStacking", "running", ({ run }) => (run.state = "focus_check"));
    expect(says(early)).toEqual(["Checking the focus", "Stay until the first photo is in, up to 4 min.", "Cancel"]);
    expect(lead(early, early.imaging.run!).at(-1)!.words).toBe(`2 h, to ${clock(early.now + 2 * H)}`);
  });

  it("is one from the moment it is asked for, whatever was photographed before", () => {
    const f = alone("runEnded", "running", ({ plan, f }) => {
      plan.current = null;
      f.imaging.stack = undefined;
    });
    expect([says(f)[0], stageNow(f)]).toEqual(["Moving to M42", "shoot"]);
    // Its target is the one that was chosen, or its end would not be known for it.
    expect(f.imaging.run!.target).toEqual({ id: "NGC 1976", name: "M42", ra_deg: 83.81867, dec_deg: -5.38967 });
  });

  it("is none before it is begun, with another target on it, or with a mosaic's panel", () => {
    const f = alone("runStacking", "ready");
    expect([f.plan?.state, f.alone, f.imaging.run!.by]).toEqual(["ready", null, "plan"]);
    const two = alone("runStacking", "running", ({ plan, item }) => plan.items.push({ ...item, name: "M81" }));
    expect([two.plan?.items.length, two.alone]).toEqual([2, null]);
    const panel = alone("runStacking", "running", ({ item }) => (item.panel = { mosaic: 0, number: 1 }));
    expect([panel.plan?.state, panel.alone]).toEqual(["running", null]);
  });

  it("is told from the console's answers, however often and in which order they come", () => {
    const f = alone("runStacking", "running");
    expect(asOne(f, f.alone)).toEqual({ imaging: f.imaging, plan: f.plan, alone: f.alone });
    // Cleared in the chat, there is only the photograph that it had made, as the console tells of that.
    expect(asOne(f, null)).toMatchObject({ plan: null, alone: null, imaging: { run: { by: "plan" } } });
  });
});

describe("a list of one between two photographs", () => {
  it("goes on with another picture, and what it has stays in sight", () => {
    const cloud = ({ run }: Told) => (run.ended!.reason = "subs_failing");
    const f = between("running", cloud);
    expect(says(f)).toEqual(["Going on with M42", "What it has is saved. It begins another picture.", "End it"]);
    expect(f.imaging.run).toMatchObject({ state: "tracking", folder: f.imaging.ran!.folder });
    // The time that a cloud took is not taken off its own.
    const typed = between("running", ({ run, plan, f }) => {
      run.settings.duration_s = H;
      plan.expected[0] = { ...plan.expected[0]!, end: f.now + 1.5 * H, until: "share" };
    });
    expect(progress(typed, typed.imaging.run!).endsAt).toBe(typed.now + 1.5 * H);
    // In the next picture there is nothing yet of the one before.
    const next = alone("runStacking", "running", ({ item }) =>
      Object.assign(item, { runs: 2, saved_runs: ["1", "2"] }),
    );
    expect(says(next)[1]).toBe("5 photos, 5 s of light, none thrown away. 2 earlier pictures are saved too.");
    // The one that is on is not an earlier one, although the list has it as saved already.
    const itself = alone("runStacking", "running", ({ item, run }) => (item.saved_runs = [run.id]));
    expect(says(itself)[1]).not.toMatch(/earlier/);
  });

  it("doesn't go on once somebody has stopped it, also before the console says so of its list", () => {
    for (const reason of ["stopped", "pushed_away", "target_changed"])
      expect(says(between("running", ({ run }) => (run.ended!.reason = reason)))).toEqual(["Ending M42", ""]);
  });

  it("says what it waits for", () => {
    const at = nights.runEnded.session.time + 900;
    const paused = (reason: string) =>
      between("paused", ({ plan, run }) => {
        plan.next = { at };
        Object.assign(run.ended!, { reason, saved: false });
      });
    expect(says(paused("subs_failing"))).toEqual([
      "Nothing saved, twice in a row",
      `Check for cloud or dew. It tries again at ${clock(at)}.`,
      "End it",
    ]);
    expect(says(paused("camera_failed"))[1]).toMatch(/^Check the camera's power and cable\. It tries again at /);
    const waiting = between("waiting", ({ plan }) => (plan.next = { at }));
    expect(says(waiting)).toEqual(["Waiting for M42", `It starts at ${clock(at)}, once it's high enough.`, "End it"]);
    const back = between("running", ({ plan, item, f }) => {
      plan.alerts = [{ kind: "restarted", at: f.now - 30, message: "" }];
      Object.assign(item, { runs: 1, saved_runs: undefined, cut_runs: ["1"] });
      f.imaging.run = undefined;
    });
    expect(says(back).slice(0, 2)).toEqual([
      "Going back to M42",
      "The telescope's computer restarted. This takes about a minute.",
    ]);
  });

  it("goes on after a question about the focus, and says when", () => {
    const f = alone("runStacking", "running", ({ run, f }) =>
      Object.assign(run, { state: "focus_pause", pause_ends_at: f.now + 840 }),
    );
    expect(says(f)[1]).toMatch(/ M42 goes on in 4 min\.$/);
  });

  it("puts the telescope away, and there is nothing to end about that", () => {
    const away = (change?: (told: Told) => void) =>
      between("resting", (told) => {
        told.f.session.goto = { ...told.f.session.goto!, state: "slewing" };
        told.item.stacked_subs = 280;
        change?.(told);
      });
    expect(says(away())).toEqual(["Putting the telescope away", "M42: 280 photos stacked and saved."]);
    // Photographed as long as was asked for, or called off before anything was.
    const none = away(({ item }) => (item.saved_runs = undefined));
    expect(says(none)[1]).toBe("Nothing of M42 was saved.");
    const refused = away(({ plan, item }) => {
      item.saved_runs = undefined;
      plan.message = "The next imaging run was refused: mount did not answer. The imaging plan ended.";
    });
    expect(says(refused)[1]).toBe("Check the mount's power and cable.");
    // It has had its time, and the console comes to that in a moment.
    expect(says(between("resting"))).toEqual(["M42 is done", ""]);
  });

  it("says that it tries again while the console would not begin it", () => {
    const refused = ({ plan, f }: Told) => {
      const why = "an exposure is in progress; it is tried again every minute for up to five minutes.";
      Object.assign(plan, { message: `The next imaging run was refused: ${why}`, next: { at: f.now + 60 } });
    };
    // Nothing of it was begun, and it would look as if the telescope were on its way.
    const first = between("running", (told) => {
      refused(told);
      Object.assign(told.item, { runs: 0, saved_runs: undefined });
      told.f.imaging.run = undefined;
    });
    const again = `The camera was busy with something else. It tries again at ${clock(first.now + 60)}.`;
    expect(says(first)).toEqual(["Can't start M42 yet", again, "End it"]);
    expect(shootView(first).tone).toBe("warn");
    // Whatever it had before, and however that ended.
    for (const reason of ["duration_limit", "camera_failed"])
      for (const state of ["running", "paused"] as const) {
        const next = between(state, (told) => (refused(told), (told.run.ended!.reason = reason)));
        expect(says(next)).toEqual(["Can't go on with M42 yet", again, "End it"]);
      }
  });

  it("does not send anybody to a cable for a part of the sensor that is left on", () => {
    // Both as the console says them, the second after a focus check that lost the camera.
    for (const why of [
      "the imaging camera has a region of interest set: clear it before an imaging run",
      "the focus aid could not put the imaging camera's settings back: the scope node is not connected",
    ])
      expect(inTheWay(`The next imaging run was refused: ${why}. The imaging plan ended.`)).toBe(
        "Only a part of the sensor is in use. Change that under Camera.",
      );
  });
});

describe("the end of a list of one", () => {
  it("is that of a photograph, and says where the telescope is", () => {
    const f = over("done", ({ item }) => (item.stacked_subs = 280));
    expect(says(f)).toEqual([
      "M42 is done",
      "280 photos, 8 s of light. It has put itself away and the cooler is off.",
      "Next target",
      "Shoot again",
    ]);
    expect([planOver(f), justEnded(f), stageNow(f)]).toEqual([null, true, "shoot"]);
    // Low or not, dawn or not: it went on until its hour. The run itself was ended by the list then.
    const dawn = over("night_end", ({ run }) => (run.ended!.reason = "stopped"));
    expect(says(dawn)[0]).toBe("M42 is done");
    const uncooled = over("done", ({ f }) => (f.imaging.camera!.cooler = false));
    expect(says(uncooled)[1]).toMatch(/ It has put itself away\.$/);
  });

  it("has come to its rest, though the word of that move itself is a moment late", () => {
    const f = over("done", ({ f }) => (f.session.goto = { ...f.session.goto!, state: "slewing" }));
    const { at } = f.alone!.ended!;
    f.session!.motion = { by: "page", tool: "imaging_plan", since: at - 3600 };
    expect([moving(f), says(f)[0]]).toEqual([false, "M42 is done"]);
    // Sent somewhere since then, it does move.
    f.session!.motion.since = at + 5;
    expect(moving(f)).toBe(true);
  });

  it("counts all of its pictures", () => {
    const three = over("done", ({ item }) => Object.assign(item, { stacked_subs: 280, saved_runs: ["1", "2", "3"] }));
    expect(says(three)[1]).toMatch(/^280 photos stacked and saved, in 3 pictures\. /);
    const cut = over("done", ({ item }) => (item.cut_runs = ["1"]));
    expect(says(cut)[1]).toMatch(/^1 picture saved, more photos on the disk\. /);
    // The last one alone would say too little.
    const ended = over("plan_stopped", ({ plan, item, run }) => {
      plan.ended!.rested = false;
      Object.assign(item, { stacked_subs: 280, saved_runs: ["1", "2"], cut_runs: ["3"] });
      run.ended!.reason = "stopped";
    });
    expect(says(ended).slice(0, 2)).toEqual([
      "You ended M42",
      `2 pictures saved, more photos on the disk. The cooler is off. Cap the tube before ${clock(ended.alone!.night!.sunrise!)}.`,
    ]);
  });

  it("warns where it could not put itself away", () => {
    const failed = (sunrise: number) =>
      over("done", ({ plan, f }) => {
        plan.ended!.rested = false;
        plan.alerts = [{ kind: "rest_failed", at: f.now - 60, message: "" }];
        plan.night!.sunrise = f.now + sunrise;
      });
    expect(shootView(failed(H))).toMatchObject({
      title: "M42 is done",
      line: `8 photos, 8 s of light. It couldn't put itself away. Cap the tube before ${clock(failed(H).now + H)}.`,
      tone: "warn",
    });
    expect(says(failed(-H))[1]).toMatch(/ If the tube is still open, cap it now\.$/);
    // Why that was is said where there are words for it here.
    const why = failed(H);
    why.alone!.alerts![0]!.message = "The rest move failed: mount did not answer. Cap the tube before sunrise.";
    expect(says(why)[1]).toMatch(/ It couldn't put itself away\. The mount stopped answering\. Cap the tube before /);
    // Stopped on the way there by somebody, it has not failed.
    const stopped = over("done", ({ plan }) => (plan.ended!.rested = false));
    expect(shootView(stopped)).toMatchObject({
      line: `8 photos, 8 s of light. The cooler is off. Cap the tube before ${clock(stopped.alone!.night!.sunrise!)}.`,
      tone: "good",
    });
  });

  it("says that it still follows where somebody has ended it to stay", () => {
    const f = over("plan_stopped", ({ plan, run, f }) => {
      plan.ended!.rested = false;
      run.ended!.reason = "stopped";
      f.session.track!.wanted = true;
      f.session.track!.state = "tracking";
      f.imaging.settings!.cooler_on = true;
    });
    expect(says(f).slice(0, 2)).toEqual(["8 photos of M42", "8 s of light. It still follows M42."]);
  });

  it("says what came between where a photograph has no word for it", () => {
    const end = (reason: string, change?: (told: Told) => void) => says(over(reason, change)).slice(0, 2);
    const nothing = ({ item, run }: Told) => {
      Object.assign(item, { saved_runs: undefined, stacked_subs: 0 });
      Object.assign(run.ended!, { saved: false });
    };
    const away = "It has put itself away.";
    expect(end("observer")).toEqual([
      "M42 was ended",
      `That was done from somewhere else. 8 photos stacked and saved. ${away}`,
    ]);
    expect(end("failing")).toEqual(["M42 was given up", `8 photos saved, then none for an hour and a half. ${away}`]);
    expect(end("failing", nothing)[1]).toBe(`Nothing could be saved for an hour and a half. ${away}`);
    expect(end("night_end", nothing)).toEqual([
      "No picture of M42",
      "It went on trying until dawn. It has put itself away and the cooler is off.",
    ]);
  });

  it("says in the page's own words why it was turned down", () => {
    const refused = (why: string) =>
      says(
        over("refused", ({ plan, item, f }) => {
          Object.assign(item, { runs: 0, saved_runs: undefined, stacked_subs: 0 });
          plan.ended!.message = `The next imaging run was refused: ${why}. The imaging plan ended.`;
          // Nothing of it was ever begun, and what the console has is from another day.
          f.imaging.run = undefined;
        }),
      ).slice(0, 2);
    const line = (why: string) => refused(why)[1]!.replace(" It has put itself away.", "");
    expect(refused("mount did not answer")).toEqual([
      "M42 couldn't start",
      "Check the mount's power and cable. It has put itself away.",
    ]);
    expect(line("the imaging camera is held by a stack")).toBe("The camera was busy with something else.");
    expect(line("the scope node is not connected")).toBe("Check the camera's power and cable.");
    expect(line("NGC 1976 is below the minimum altitude")).toBe("It was too low.");
    expect(line("the mount is already moving")).toBe("The telescope was still moving.");
    expect(line("the night has no sync yet")).toBe("Check the camera and the mount.");
  });

  it("is no news any more once something else was photographed, or another night has come", () => {
    const later = (change: (told: Told) => void) => over("done", change).alone;
    expect(later(() => {})).not.toBeNull();
    expect(later(({ run, plan }) => (run.started_at = plan.ended!.at + 30))).toBeNull();
    expect(later(({ plan, f }) => (plan.ended!.at = f.now - 13 * H))).toBeNull();
    // What was begun since is known by its folder only, once the telescope's computer has been off.
    const folder = (after: number) =>
      later(({ plan, f }) => {
        const at = new Date((plan.ended!.at + after) * 1000).toISOString().slice(0, 19).replaceAll(":", "-");
        Object.assign(f.imaging, { run: undefined, unfinished_run: `runs/${at}Z-M31` });
      });
    expect([folder(-600) != null, folder(600)]).toEqual([true, null]);
  });
});

describe("what comes after an hour", () => {
  it("is that it puts itself away, unless there is evening left", () => {
    const at = (hour: number) => new Date(2026, 11, 23, hour, 5).getTime() / 1000;
    expect([19, 23, 0, 4].map((h) => usually(at(h)))).toEqual(["stays", "stays", "away", "away"]);
  });

  it("can't be that where the console's one list is still wanted", () => {
    const now = nights.runEnded.session.time;
    const list = (state: PlanView["state"], done: boolean, change: (told: Told) => void = () => {}) => {
      let plan!: PlanView;
      between(state, (told) => {
        plan = told.plan;
        plan.items.push({ ...told.item, name: "M81", done });
        told.item.done = true;
        change(told);
      });
      return wanted(plan, now);
    };
    expect([wanted(null, now), list("running", true)]).toEqual([false, true]);
    const ended = ({ plan }: Told) =>
      (plan.ended = { reason: "plan_stopped", at: now - 60, message: "", rested: true });
    expect([list("ended", false, ended), list("ended", true, ended)]).toEqual([true, false]);
    // Another night's can go.
    const old = (told: Told) => (ended(told), (told.plan.night!.end = now - H));
    expect(list("ended", false, old)).toBe(false);
  });
});
