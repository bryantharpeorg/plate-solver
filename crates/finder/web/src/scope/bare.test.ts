import { describe, expect, it } from "vitest";
import type { ImagingRun, ImagingView, StackView } from "../api";
import { careFor, followed, grown, noted, photosIn, standsOn, withPlain, type Bare } from "./bare";
import { SPOT } from "./framing";
import { engaged, justEnded, lead, progress, running, shootView, stackOf, stageNow, type Facts } from "./guide";
import nights from "./test/nights.json";
import { clock } from "./words";

type Name = keyof typeof nights;
type Night = Facts & { imaging: ImagingView; session: NonNullable<Facts["session"]> };
/** A recorded night, and whatever else `change` makes of it. */
function facts(name: Name, change: (f: Night) => void = () => {}): Night {
  const night = structuredClone(nights[name]) as unknown as Omit<Night, "online" | "now">;
  const f = { ...night, online: true, now: night.session.time! } as Night;
  change(f);
  return f;
}
/** The camera is ready and M42 is followed. Nothing has been photographed yet. */
const there = (change: (f: Night) => void = () => {}) =>
  facts("runTracking", (f) => {
    f.imaging.run = undefined;
    change(f);
  });
const recorded = nights.runStacking.imaging.stack as unknown as StackView;
/** A plain stack that began `ago` seconds ago. */
const begun = (f: Facts, ago: number, more: Partial<StackView> = {}): StackView => ({
  ...structuredClone(recorded),
  id: "2026-01-16T02-10-00Z-M42",
  started_at: f.now - ago,
  taken: 14,
  stacked: 14,
  ...more,
});
/** That one going on over M42, the way the page sees it: this phone has begun it for five minutes, or `note` says otherwise. */
function going(
  ago: number,
  more: Partial<StackView> = {},
  note: Partial<Bare> | null = {},
  change?: (f: Night) => void,
) {
  const f = there((f) => {
    f.imaging.stack = begun(f, ago, more);
    change?.(f);
  });
  const of = { id: "NGC 1976", name: "M42", ra_deg: 83.8, dec_deg: -5.4 };
  const mine = { id: f.imaging.stack!.id, at: f.now - ago, of, on: "NGC 1976", seconds: 300, sent: 42, ...note };
  const kept = noted(f.imaging, note != null ? mine : null, f);
  f.imaging = withPlain(f.imaging, kept, f);
  return { f, note: kept, run: f.imaging.run! };
}
const over = (more: Partial<StackView> = {}): Partial<StackView> => ({
  state: "ended",
  ended_at: nights.runTracking.session.time - 5,
  ended_reason: "stopped",
  ...more,
});
/** What the page says and offers. */
const says = (f: Facts) => {
  const { title, line, main, more } = shootView(f);
  return [title, line ?? "", main?.label ?? "", ...more.map((a) => a.label)];
};

/** While nothing is wrong with it, as of any photograph. */
const FINE = "14 photos, 5 s of light, none thrown away. Tracking steady, camera not cooled.";

describe("a plain stack", () => {
  it("is shown as a photograph of what is followed", () => {
    const { f, note, run } = going(120, {}, null);
    expect(note).toMatchObject({ id: "2026-01-16T02-10-00Z-M42", on: "NGC 1976", of: { id: "NGC 1976", name: "M42" } });
    expect(run).toMatchObject({ state: "stacking", folder: "runs/2026-01-16T02-10-00Z-M42" });
    expect(running(f)).toBe(run);
    expect(engaged(f)).toBe(true);
    expect(stackOf(f)).toBe(f.imaging.stack);
    expect(stageNow(f)).toBe("shoot");
  });

  it("has as long as it was asked for on the phone that began it, whatever number the console was given", () => {
    const { f, run } = going(120, { options: { ...recorded.options, subs: 42 } });
    expect(progress(f, run)).toMatchObject({ left: 180, endsAt: f.now + 180, share: 0.4 });
    expect(says(f)).toEqual(["3 min left", FINE, "", "End and save"]);
  });

  it("goes by that number on every other one", () => {
    // 14 photos in 70 seconds, and 28 more to come.
    const { f } = going(70, { options: { ...recorded.options, subs: 42 } }, null);
    expect(says(f)[0]).toBe("2 min left");
  });

  it("is of what was followed when it began, also once that is let go", () => {
    const { note } = going(120, {}, null);
    const later = there((f) => {
      f.session.track!.wanted = false;
      f.imaging.stack = begun(f, 240);
    });
    expect(noted(later.imaging, note, later)).toBe(note);
  });

  it("has no name on a bare spot, or where the telescope was pushed to", () => {
    const here = going(120, {}, null, (f) => void (f.session.track!.target!.id = "here"));
    expect(here.run.target).toMatchObject({ id: "NGC 1976", name: SPOT });
    const pushed = going(120, {}, null, (f) => {
      f.session.track!.push = { state: "following", ra_deg: 84.4, dec_deg: -5.1, at: f.now - 20 };
    });
    expect(pushed.run.target.name).toBe(SPOT);
  });

  it("goes by the console's own name for it once it is over", () => {
    const { f, run } = going(400, over(), null);
    expect(run.target).toMatchObject({ id: "NGC 1976", name: "M42" });
    expect(justEnded(f)).toBe(true);
    const other = going(400, over({ id: "2026-01-16T02-10-00Z-NGC-281" }), null);
    expect(other.run.target.name).toBe("NGC 281");
    expect(justEnded(other.f)).toBe(false);
  });

  it("is as long as it was asked for, or as it took, also where somebody else has begun it", () => {
    const { subs: _, ...without } = recorded.options;
    const options = { ...without, subs: 100 };
    const reference = { ...recorded.reference!, exposure_ms: 20_000 };
    // A hundred photos of 20 s, and about two seconds between them.
    expect(going(400, over({ options, reference }), null).run.settings.duration_s).toBe(37 * 60);
    expect(going(400, over({ options: without }), null).run.settings.duration_s).toBe(395);
  });

  it("is not a photograph's own, nor shown while one is on or after a later one", () => {
    const own = facts("runEnded");
    expect(withPlain(own.imaging, null, own)).toBe(own.imaging);
    const on = facts("runCentring", (f) => void (f.imaging.stack = begun(f, 3000, over())));
    expect(withPlain(on.imaging, null, on).run!.state).toBe("centring");
    const later = facts("runEnded", (f) => void (f.imaging.stack = begun(f, 90_000, over())));
    expect(withPlain(later.imaging, null, later).run!.bare).toBeUndefined();
  });

  it("gives the photograph before it its place back, should the console have forgotten it", () => {
    const f = facts("runEnded", (f) => void (f.imaging.stack = begun(f, 60)));
    const last = f.imaging.run;
    const shown = withPlain(f.imaging, null, f);
    expect(shown.run!.bare).toBeDefined();
    expect(withPlain({ ...shown, stack: undefined }, null, f).run).toBe(last);
  });

  it("stands by where the telescope can't follow for a while", () => {
    const paused = { reason: "track", words: "Track is restarting" };
    expect(going(120, { paused }).run.state).toBe("paused_by_tracker");
    const overhead = going(120, {}, {}, (f) => void (f.session.track!.state = "keyhole_wait"));
    expect(says(overhead.f)[0]).toBe("M42 is passing overhead");
  });
});

describe("the telescope is on it already", () => {
  it("while it follows just that, and nobody has pushed it away", () => {
    const f = there();
    expect([standsOn(f), standsOn(f, "M42"), standsOn(f, "M45")]).toEqual([true, true, false]);
    f.session.track!.push = { state: "following", ra_deg: 84.4, dec_deg: -5.1, at: f.now };
    expect(standsOn(f)).toBe(false);
    // It is on its way, and Track waits for that.
    expect(standsOn(facts("going"))).toBe(false);
  });

  it("but one bare spot is not another", () => {
    const at = (ra_deg: number) =>
      followed(there((f) => Object.assign(f.session.track!.target!, { id: "here", ra_deg })));
    expect(at(83.81867)).toBe(at(83.8187));
    expect(at(83.81867)).not.toBe(at(85));
  });
});

describe("one that waits for the telescope to come to rest", () => {
  const waiting = (waited: number, change?: (f: Night) => void) => {
    const f = there((f) => {
      f.session.track!.readout!.distance_arcsec = 40;
      change?.(f);
    });
    const of = { id: "NGC 1976", name: "M42", ra_deg: 83.8, dec_deg: -5.4 };
    const note: Bare = { id: null, at: f.now - waited, of, on: "NGC 1976", seconds: 300 };
    f.imaging = withPlain(f.imaging, noted(f.imaging, note, f), f);
    return { f, does: careFor(f, note)?.what, note };
  };

  it("says so, and what comes then", () => {
    const { f } = waiting(5);
    expect(lead(f, running(f)!)).toEqual([
      { name: "Follow M42", state: "now", words: "Settling" },
      { name: "Photograph", state: "ahead", words: `5 min, to ${clock(f.now + 300)}` },
    ]);
    expect(says(f)).toEqual(["On M42", "Stay until the first photo is in.", "", "Cancel"]);
  });

  it("begins once it is within 10″, or after a minute all the same", () => {
    expect(waiting(5).does).toBeUndefined();
    expect(waiting(5, (f) => void (f.session.track!.readout!.distance_arcsec = 9)).does).toBe("begin");
    expect(waiting(61).does).toBe("begin");
  });

  it("does not begin after all where the telescope has gone on, or this phone has slept over it", () => {
    expect(waiting(5, (f) => void (f.session.track!.wanted = false)).does).toBe("forget");
    expect(waiting(5, (f) => void (f.session.track!.target!.id = "NGC 1432")).does).toBe("forget");
    expect(waiting(5, (f) => void (f.imaging.run = facts("runCentring").imaging.run)).does).toBe("forget");
    expect(waiting(600).does).toBe("forget");
  });

  it("is known by its number where the console's answer was lost, and the last one is not taken for it", () => {
    const { f, note } = waiting(5);
    const sent = { ...note, sent: 42 };
    const [its, theirs] = [42, 20].map((subs) => begun(f, 2, { options: { ...recorded.options, subs } }));
    expect(noted({ ...f.imaging, stack: its }, sent, f)).toMatchObject({ id: its!.id, seconds: 300 });
    expect(noted({ ...f.imaging, stack: theirs }, sent, f)!.seconds).toBeUndefined();
    expect(noted({ ...f.imaging, stack: begun(f, 3000, over()) }, sent, f)).toBe(sent);
  });
});

describe("what it needs of the phone that began it", () => {
  const care = ({ f, note }: { f: Facts; note: Bare | null }) => careFor(f, note);
  const fast = { stacked: 60, options: { ...recorded.options, subs: 100 } };
  const enough = { stacked: 60, options: { ...recorded.options, subs: 330 } };

  it("is an end when its time is up, however late that is seen", () => {
    expect(care(going(299, enough))).toBeNull();
    expect(care(going(300, enough))).toEqual({ what: "end", why: "time" });
    expect(care(going(9000, enough))).toEqual({ what: "end", why: "time" });
  });

  it("is an end as well once the telescope is somewhere else, or follows nothing", () => {
    const ends = (change: (f: Night) => void) => care(going(60, enough, {}, change));
    expect(ends((f) => void (f.session.track!.target!.id = "NGC 1432"))).toEqual({ what: "end", why: "moved" });
    expect(ends((f) => void (f.session.goto = facts("going").session.goto))).toEqual({ what: "end", why: "moved" });
    expect(ends((f) => void (f.session.track!.push = { state: "moving" }))).toEqual({ what: "end", why: "moved" });
    const off = { wanted: false, state: "off" as const };
    const stopped = { ...off, ended_reason: "stopped" };
    expect(ends((f) => void Object.assign(f.session.track!, stopped))).toEqual({ what: "end", why: "let go" });
    // The mount has gone quiet, and may come back.
    const lost = { ...off, ended_reason: "link_lost" };
    expect(ends((f) => void Object.assign(f.session.track!, lost))).toBeNull();
  });

  it("is more photos where they come faster than its number was meant for", () => {
    // One a second: a hundred would be all there long before five minutes are over.
    expect(care(going(60, fast))).toEqual({ what: "more", subs: 312 });
    expect(care(going(60, enough))).toBeNull();
    // Of the first one or two nobody can tell how fast they come.
    expect(care(going(2, { ...fast, stacked: 2 }))).toBeNull();
  });

  it("is to be told once more where the end was not heard", () => {
    expect(care(going(60, enough, { why: "hand" }))).toEqual({ what: "end", why: "hand" });
  });

  it("is nothing for one that somebody else has begun", () => {
    expect(care(going(9000, enough, null))).toBeNull();
    expect(care(going(60, over(), {}))).toBeNull();
  });

  it("is a number to go by that takes a second or two for each photo beside its length", () => {
    expect([1, 5, 12.5, 400].map((s) => photosIn(300, s))).toEqual([100, 42, 20, 1]);
  });
});

describe("one that the telescope's computer went down in the middle of", () => {
  /** It is up again, and says nothing of it. */
  const after = (note: Partial<Bare> = {}, change: (f: Night) => void = () => {}) => {
    const { f, note: kept } = going(120, {}, note);
    Object.assign(f.imaging, { run: undefined, stack: undefined });
    f.session.track = { wanted: false, state: "off" };
    f.now += 200;
    f.imaging.unfinished_run = undefined;
    change(f);
    f.imaging = withPlain(f.imaging, { ...kept!, id: name(f, 320) }, f);
    return f;
  };
  const name = (f: Night, ago: number) =>
    `${new Date((f.now - ago) * 1000).toISOString().slice(0, 19).replaceAll(":", "-")}Z-M42`;

  it("is cut short like any other, on the phone that has begun it", () => {
    expect(says(after())).toEqual([
      "M42 was cut short",
      "The telescope's computer went down in the middle of it. The photos up to then are on its disk, not stacked.",
      "Photograph M42 again",
      "Another target",
    ]);
    expect(stageNow(after())).toBe("shoot");
  });

  it("is nothing where it was over by then, or this phone knows of it only by looking on", () => {
    for (const note of [{ why: "hand" }, { over: true }, { seconds: undefined }] as Partial<Bare>[])
      expect(after(note).imaging.unfinished_run).toBeUndefined();
  });

  it("gives way to a photograph that was cut short after it", () => {
    const f = after({}, (f) => (f.imaging.unfinished_run = `runs/${name(f, 60)}`));
    expect(f.imaging.unfinished_run).toBe(`runs/${name(f, 60)}`);
  });

  it("is known to be over as soon as the console has said so", () => {
    expect(going(120).note).not.toHaveProperty("over");
    expect(going(120, over()).note).toMatchObject({ over: true, seconds: 300 });
  });
});

describe("what is said of a plain stack", () => {
  const since = (f: Facts, run: ImagingRun, ago: number) => ({
    ...f,
    grown: { of: run.id, stacked: run.subs.stacked, at: f.now - ago },
  });

  it("is that it has no end, where it was begun in the chat without one", () => {
    const { f } = going(200, { exposure_s: 120 }, null);
    expect(says(f)).toEqual([
      "Photographing here",
      "14 photos, 2 min of light. It goes on until you end it.",
      "",
      "End and save",
    ]);
    const off = { wanted: false, state: "off" as const, ended_reason: "stopped" };
    const alone = going(200, {}, {}, (f) => void Object.assign(f.session.track!, off));
    const theirs = { ...alone.f, imaging: withPlain(alone.f.imaging, { ...alone.note!, seconds: undefined }, alone.f) };
    expect(says(theirs)[1]).toBe("It goes on, but the telescope no longer follows.");
  });

  it("is that nothing can be used, once two minutes have gone by like that", () => {
    const { f, run } = going(200, {}, {});
    expect(says(since(f, run, 119))[1]).toBe(FINE);
    expect(says(since(f, run, 121))).toEqual([
      "2 min left",
      "Nothing can be used: too few stars, or a cloud.",
      "End it",
    ]);
    // With photos of a minute each that is only two of them.
    f.imaging.settings!.exposure_ms = 60_000;
    expect(says(since(f, run, 121))[1]).toBe(FINE);
  });

  it("counts those two minutes from the last photo that this phone has seen come in", () => {
    const { f } = going(200);
    const [first, more] = [f.imaging, { ...f.imaging, stack: begun(f, 200, { stacked: 15 }) }];
    const seen = grown(null, first, 1000)!;
    expect(grown(seen, first, 1060)).toBe(seen);
    expect(grown(seen, more, 1090)).toMatchObject({ stacked: 15, at: 1090 });
    // Without a single one it is since it began, however late the page is opened.
    const none = { ...f.imaging, stack: begun(f, 200, { stacked: 0 }) };
    expect(grown(null, none, f.now)!.at).toBe(f.now - 200);
    expect(grown(seen, { ...f.imaging, stack: begun(f, 200, over()) }, 1100)).toBeNull();
  });

  const ends = (stack: Partial<StackView>, note: Partial<Bare> | null = {}) =>
    says(going(400, over(stack), note).f).slice(0, 2);

  it("is how it ended, and never that you ended it where that is not known", () => {
    const done = ["M42 is done", "14 photos, 5 s of light. It still follows M42."];
    expect(ends({}, { why: "time" })).toEqual(done);
    expect(ends({ ended_reason: "count" }, null)).toEqual(done);
    const ended = ["14 photos of M42", "5 s of light. It still follows M42."];
    expect(ends({}, { why: "hand" })).toEqual(ended);
    expect(ends({}, null)).toEqual(ended);
    expect(ends({}, { why: "moved" })).toEqual(["M42 ended when the telescope moved", "14 photos are saved."]);
    expect(ends({}, { why: "let go" })).toEqual(["M42 ended", "The telescope stopped following. 14 photos are saved."]);
    expect(ends({ ended_reason: "camera" })[0]).toBe("The camera stopped answering");
    expect(ends({ stacked: 0 }, { why: "time" })).toEqual([
      "It lost sight of the stars",
      "Cloud, dew, or photos too short for enough stars.",
    ]);
  });

  it("begins with a capital also where it is only of this spot", () => {
    const of = { id: "NGC 1976", name: SPOT, ra_deg: 0, dec_deg: 0 };
    expect(ends({}, { of, why: "time" })[0]).toBe("This spot is done");
    expect(ends({}, { of, why: "moved" })[0]).toBe("This spot ended when the telescope moved");
    expect(ends({}, { of, why: "hand" })[0]).toBe("14 photos of this spot");
  });
});
