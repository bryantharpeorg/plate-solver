import { describe, expect, it } from "vitest";
import type { ImagingRun, PlanView, StackView } from "./api";
import { cap, doneView, justFinished, passedPicture, whosePicture, witnessed } from "./done";
import { nightOf } from "./sky/astro";
import type { Facts } from "./guide";
import nights from "./test/nights.json";
import { clock } from "./words";

type Change = (f: Facts) => void;
/** M42, half an hour of it, just over: ninety photos of 20 s, the camera cold, and the telescope still follows it. */
function facts(...changes: Change[]): Facts {
  const night = structuredClone(nights.runEnded) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { plan: null, ...night, online: true, now: night.session!.time! };
  const { run, stack, settings, status } = f.imaging!;
  Object.assign(settings!, { exposure_ms: 20_000, cooler_on: true, set_temp_c: -10 });
  Object.assign(status!, { temp_c: -10.2 });
  Object.assign(stack!, { stacked: 90, taken: 90, exposure_s: 1800 });
  Object.assign(run!, { subs: { stacked: 90, dropped: {} } });
  run!.ended = { ...run!.ended!, at: f.now - 30 };
  f.session!.pointing!.time = f.now;
  for (const change of changes) change(f);
  return f;
}
const stack = (more: Partial<StackView>) => (f: Facts) => void Object.assign(f.imaging!.stack!, more);
const run = (more: Partial<ImagingRun>) => (f: Facts) => void Object.assign(f.imaging!.run!, more);
const because = (reason: string, message = "") =>
  ((f) => Object.assign(f.imaging!.run!.ended!, { reason, message })) as Change;
/** Nothing came of it. */
const empty: Change = (f) => {
  f.imaging!.run!.subs = { stacked: 0, dropped: {} };
  f.imaging!.run!.ended!.saved = false;
  f.imaging!.stack = null as never;
};
const letGo: Change = (f) => void (f.session!.track = { ...f.session!.track!, wanted: false, state: "off" });
const warmed: Change = (f) => {
  f.imaging!.settings!.cooler_on = false;
  f.imaging!.status!.temp_c = 12;
};
const witness =
  (matching: boolean | null): Change =>
  (f) =>
    void (f.witness = { of: f.imaging!.run!.id, matching });
const exposure =
  (seconds: number): Change =>
  (f) => {
    f.imaging!.settings!.exposure_ms = seconds * 1000;
    f.imaging!.stack!.exposure_s = seconds * f.imaging!.stack!.stacked;
  };
const said = (...changes: Change[]) => {
  const f = facts(...changes);
  const { title, line, main, more } = doneView(f, f.imaging!.run!);
  return [title, line, `[${main?.label}]`, ...more.map((a) => a.label)];
};
const SUNRISE = (() => {
  const f = facts();
  const { lat_deg: lat, lon_deg: lon } = f.session!.site!;
  return nightOf({ lat, lon }, f.now)!.rise!;
})();

describe("a photograph that got all its time", () => {
  it("says what it has and that the telescope still follows it, and leads on to the next", () => {
    expect(said()).toEqual([
      "M42 is done",
      "90 photos, 30 min of light. It still follows M42.",
      "[Next target]",
      "Shoot again",
      "End the night",
    ]);
  });

  it("says by when the tube has to be capped once it stands still", () => {
    expect(said(letGo)[1]).toBe(`90 photos, 30 min of light. It stands still. Cap the tube before ${clock(SUNRISE)}.`);
    // It stands still, and nothing is left to switch off either.
    expect(said(letGo, warmed)).not.toContain("End the night");
    expect(said(letGo)).toContain("End the night");
  });

  it("offers the darks it went without before the end of the night", () => {
    const without: Change = (f) =>
      void (f.imaging!.calibration = { set: null, match: { bad_pixels: 1, missing: ["dark"] } } as never);
    expect(said(without).slice(3)).toEqual(["Shoot again", "Take darks"]);
  });

  it("says what is worth knowing before the next one, in place of where the telescope is", () => {
    const dropped = (dropped: Record<string, number>) => run({ subs: { stacked: 90, dropped } as never });
    expect(said(dropped({ soft: 31 }))[1]).toBe("90 photos, 30 min of light. 31 were soft: focus before the next one.");
    // Somebody has done that since, on whichever phone.
    const focused: Change = ({ imaging }) =>
      void (imaging!.focus = {
        ...imaging!.focus!,
        record: { tonight: { value: 3.1, at: imaging!.run!.ended!.at + 60 } },
      });
    expect(said(dropped({ soft: 31 }), focused)[1]).not.toMatch(/soft/);
    // A few of them are no news, and neither is what the computer had no time for.
    expect(said(dropped({ soft: 9, behind: 60 }))[1]).toMatch(/It still follows M42\.$/);
    expect(said(stack({ shortened: { taken_s: 12.5 } as never }))[1]).toBe(
      "90 photos, 30 min of light. 12.5 s each, or the corners would smear.",
    );
  });

  it("is over with the Sun, and then the tube is what matters", () => {
    expect(said(because("sun_up")).slice(0, 2)).toEqual([
      "The Sun came up",
      `90 photos, 30 min of light. Cap the tube before ${clock(SUNRISE)}.`,
    ]);
    expect(cap(null, 1000)).toBe("Cap the tube before sunrise.");
    expect(cap(900, 1000)).toBe("If the tube is still open, cap it now.");
  });
});

describe("one that somebody stopped", () => {
  it("says how much there is of it", () => {
    expect(said(because("stopped")).slice(0, 3)).toEqual([
      "90 photos of M42",
      "30 min of light. It still follows M42.",
      "[Next target]",
    ]);
  });

  it("begins again at once where there was nothing yet", () => {
    expect(said(because("stopped"), empty)).toEqual([
      "You stopped it",
      "Nothing was saved.",
      "[Try again]",
      "Next target",
    ]);
  });
});

describe("the end of the night", () => {
  const closed: Change = (f) => {
    letGo(f);
    warmed(f);
    f.closed = f.now - 5;
  };

  it("says that all is off and what is left to do by hand", () => {
    expect(said(closed)).toEqual([
      "It stands still",
      `The cooler is off. Cap the tube before ${clock(SUNRISE)}.`,
      "[Next target]",
      "Shoot again",
    ]);
  });

  it("is no more once it follows something again, or another photograph is over", () => {
    expect(said(closed, (f) => void (f.session!.track!.wanted = true))[0]).toBe("M42 is done");
    expect(said(closed, (f) => void (f.closed = f.imaging!.run!.ended!.at - 100))[0]).toBe("M42 is done");
  });
});

describe("a picture that could not be saved", () => {
  const folder: Change = (f) => {
    f.imaging!.stack!.id = "2026-01-16T02-48-35Z-M42";
    f.imaging!.run!.folder = `/data/imaging/${f.imaging!.stack!.id}`;
  };
  const unsaved: Change = (f) => void (f.imaging!.run!.ended!.saved = false);

  it("says where its photos are, whatever ended it", () => {
    expect(said(folder, unsaved)).toEqual([
      "The picture of M42 couldn't be saved",
      "Its 90 photos are all there, in 2026-01-16T02-48-35Z-M42. Is the disk full?",
      "[Next target]",
      "Photograph M42 again",
    ]);
    expect(said(folder, stack({ save_error: "no space left" }))[0]).toBe("The picture of M42 couldn't be saved");
    expect(said(folder, unsaved, run({ subs: { stacked: 1, dropped: {} } }))[1]).toMatch(
      /^Its one photo is there, in /,
    );
  });
});

describe("one that ran out of stars", () => {
  const failing = (why: string) =>
    because(
      "subs_failing",
      `Ended: no sub was stacked for 10 minutes (${why}). Cloud, dew or a tree is the usual cause.`,
    );
  const gone = failing("not solved 31, soft 2");

  it("was in cloud where the finder saw none either", () => {
    expect(said(gone, witness(false))).toEqual([
      "It lost sight of the stars",
      "Cloud, dew or a tree, most likely. 90 photos, 30 min of light.",
      "[Photograph M42 again]",
      "Next target",
    ]);
    // Nobody was there to see.
    expect(said(gone, witness(null))[1]).toMatch(/^Cloud, dew, or photos too short for enough stars\./);
  });

  it("had photos that were too short where the finder still saw them, and takes longer ones", () => {
    expect(said(gone, witness(true), exposure(4))).toEqual([
      "Too few stars in its photos",
      "The finder still sees stars, so it's no cloud. Take longer ones. 90 photos, 6 min of light.",
      "[Photograph it again]",
      "Next target",
    ]);
  });

  it("was looking at something else where they were long enough", () => {
    expect(said(gone, witness(true), exposure(20)).slice(0, 3)).toEqual([
      "Sharp photos that match nothing",
      "Was the finder off, or knocked? 90 photos, 30 min of light.",
      "[Line up the finder]",
    ]);
  });

  it("goes by what the console counted at the end, where that was no lack of stars", () => {
    expect(said(failing("soft 28, too few stars 3"), witness(true))).toEqual([
      "Its last photos were soft",
      "Check the focus. 90 photos, 30 min of light.",
      "[Focus again]",
      "Photograph M42 again",
      "Next target",
    ]);
    expect(said(failing("not steady 30"), witness(true)).slice(0, 2)).toEqual([
      "Its last photos weren't steady",
      "Wind, or a cable? 90 photos, 30 min of light.",
    ]);
  });

  it("is seen by whoever has the page open when it ends, and that stays so", () => {
    const f = facts(gone);
    const seen = witnessed(null, f)!;
    expect(seen).toEqual({ of: f.imaging!.run!.id, matching: true });
    // An hour later there are no stars any more.
    f.now += 3600;
    expect(witnessed(seen, f)).toBe(seen);
    expect(witnessed(null, f)).toEqual({ of: f.imaging!.run!.id, matching: null });
    expect(
      witnessed(
        seen,
        facts((x) => void delete x.imaging!.run!.ended),
      ),
    ).toBeNull();
  });
});

describe("one that something broke off", () => {
  it("says what, what to do about it, and what there is", () => {
    const [title, line, main] = said(because("link_lost"));
    expect([title, line, main]).toEqual([
      "The mount stopped answering",
      "Check its power and cable. 90 photos, 30 min of light.",
      "[Photograph M42 again]",
    ]);
    expect(said(because("camera_failed"), empty).slice(0, 3)).toEqual([
      "The camera stopped answering",
      "Check its power and cable. Nothing was saved.",
      "[Try again]",
    ]);
  });

  it("says how far off it still was when it could not be centred", () => {
    const centring = { attempt: 3, attempts: 3, offset_arcsec: 540, tolerance_arcsec: 30 } as never;
    expect(said(because("not_centred"), empty, run({ centring })).slice(0, 2)).toEqual([
      "Couldn't centre M42",
      "It was still 9′ off. Nothing was saved.",
    ]);
  });

  it("puts the console's own words last, where this page has none", () => {
    expect(
      said(because("stack_failed", "Ended: the stack stopped: the picture is locked."), empty).slice(0, 2),
    ).toEqual(["It had to stop", "The stack stopped: the picture is locked. Nothing was saved."]);
  });
});

describe("whose the last picture is", () => {
  const listed =
    (state: string, ...names: string[]): Change =>
    (f) => {
      f.imaging!.run!.by = "plan";
      f.plan = {
        state,
        alerts: [],
        expected: [],
        items: names.map((name) => ({ target: name, name, runs: 1, saved_runs: [], stacked_s: 0, stacked_subs: 0 })),
        current: { item: 1, target: "NGC 2168", run: "next" },
      } as unknown as PlanView;
    };
  const own: Change = (f) => {
    f.imaging!.stack!.id = "2026-01-16T02-48-35Z-M42";
    f.imaging!.run!.folder = "/data/imaging/2026-01-16T02-48-35Z-M42";
  };

  it("is noted while its photograph is there, and kept for as long as the picture is", () => {
    const f = facts(own, listed("running", "M42", "M35"));
    const whose = whosePicture(null, f)!;
    const run = f.imaging!.run!;
    expect(whose).toEqual({ of: "2026-01-16T02-48-35Z-M42", run, name: "M42" });
    expect(whosePicture(whose, f)).toBe(whose);
    // The next photograph has begun, and its first photo is a while away.
    f.imaging!.run = { ...run, id: "next", folder: "/data/imaging/2026-01-16T03-30-00Z-M35", state: "slewing" };
    expect(whosePicture(whose, f)).toBe(whose);
    f.imaging!.stack = null as never;
    expect(whosePicture(whose, f)).toBeNull();
  });

  it("is read from the name of its folder on a page that was opened since", () => {
    const f = facts(own, listed("running", "M35", "NGC 281 19' W", "M42"));
    f.imaging!.run!.folder = "/data/imaging/2026-01-16T03-30-00Z-M35";
    expect(whosePicture(null, f)).toMatchObject({ run: null, name: "M42" });
    f.imaging!.stack!.id = "2026-01-16T02-48-35Z-NGC-281-19--W";
    expect(whosePicture(null, f)!.name).toBe("NGC 281");
    f.imaging!.stack!.id = "2026-01-16T02-48-35Z-NGC-891";
    expect(whosePicture(null, f)).toBeNull();
  });

  it("stays on show while a list goes on to its next target, until that one's first photo", () => {
    const f = facts(own, listed("running", "M42", "M35"), stack({ state: "ended", preview: "/p.jpg?v=9" }));
    f.whose = whosePicture(null, f);
    const last = { url: "/p.jpg?v=9&of=2026-01-16T02-48-35Z-M42", name: "M42", run: f.imaging!.run!.id, held: false };
    expect(justFinished(f)).toEqual(last);
    const next = { id: "next", folder: "/data/imaging/2026-01-16T03-30-00Z-M35", state: "focusing", ended: null };
    Object.assign(f.imaging!.run!, { ...next, started_at: f.now - 60 });
    f.imaging!.frame = { ...f.imaging!.frame!, preview: "/frame.jpg", start: f.now - 200 };
    // That photo is still of the one before.
    expect(justFinished(f)).not.toBeNull();
    f.imaging!.frame.start = f.now - 10;
    expect(justFinished(f)).toBeNull();
  });

  it("doesn't come back while the new target's next photo is exposed, once one of its own has been shown", () => {
    const f = facts(own, listed("running", "M42", "M35"), stack({ state: "ended", preview: "/p.jpg?v=9" }));
    f.whose = whosePicture(null, f);
    const next = { id: "next", folder: "/data/imaging/2026-01-16T03-30-00Z-M35", state: "focusing", ended: null };
    Object.assign(f.imaging!.run!, { ...next, started_at: f.now - 60 });
    // M35's first photo is exposed: M42's picture is there, as long as there is nothing better.
    f.imaging!.frame = { ...f.imaging!.frame!, state: "exposing", preview: undefined, start: undefined };
    f.passed = passedPicture(f.passed, f);
    expect(justFinished(f)).toMatchObject({ name: "M42" });
    // It has come in.
    f.imaging!.frame = { ...f.imaging!.frame, state: "saved", preview: "/frame.jpg", start: f.now - 10 };
    f.passed = passedPicture(f.passed, f);
    expect(justFinished(f)).toBeNull();
    // And the next one is exposed, with no start and no picture yet.
    f.imaging!.frame = { ...f.imaging!.frame, state: "exposing", preview: undefined, start: undefined };
    f.passed = passedPicture(f.passed, f);
    expect(justFinished(f)).toBeNull();
  });

  it("isn't taken for passed by the last photo of its own photograph", () => {
    const f = facts(own, listed("running", "M42", "M35"), stack({ state: "ended", preview: "/p.jpg?v=9" }));
    f.whose = whosePicture(null, f);
    // The stack has ended and the run not yet, and the frame is still the last one it saved.
    Object.assign(f.imaging!.run!, { state: "stacking", started_at: f.now - 600 });
    f.imaging!.frame = { ...f.imaging!.frame!, state: "saved", preview: "/frame.jpg", start: f.now - 40 };
    f.passed = passedPicture(f.passed, f);
    expect(f.passed).toBeNull();
    const next = { id: "next", folder: "/data/imaging/2026-01-16T03-30-00Z-M35", state: "focusing", ended: null };
    Object.assign(f.imaging!.run!, { ...next, started_at: f.now - 30 });
    expect(justFinished(f)).toMatchObject({ name: "M42" });
  });

  it("is one of more to come where it was only held up, and none of tonight's where it was of last night", () => {
    const f = facts(own, listed("running", "M42", "M35"), stack({ state: "ended", preview: "/p.jpg?v=9" }));
    f.imaging!.run!.ended!.reason = "stopped";
    f.whose = whosePicture(null, f);
    expect(justFinished(f)).toMatchObject({ name: "M42", held: true });
    f.now += 20 * 3600;
    expect(justFinished(f)).toBeNull();
  });

  it("is shown so only while the list goes on", () => {
    const f = facts(own, listed("running", "M42", "M35"), stack({ state: "ended", preview: "/p.jpg?v=9" }));
    f.whose = whosePicture(null, f);
    f.plan!.state = "ended";
    expect(justFinished(f)).toBeNull();
    f.plan!.state = "running";
    f.whose = null;
    expect(justFinished(f)).toBeNull();
  });
});
