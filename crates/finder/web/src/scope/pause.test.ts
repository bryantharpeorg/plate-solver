import { describe, expect, it } from "vitest";
import type { ImagingRun, ImagingView } from "../api";
import { focusView, lead, shootView, stageNow, type Facts } from "./guide";
import { checksFirst, due, goesOn, type Begun } from "./pause";
import nights from "./test/nights.json";
import { clock } from "./words";

type Check = ImagingRun["focus"];
const [FEW, WIDE]: Check[] = [
  { verdict: "unmeasurable", unit: "px" },
  { verdict: "clearly_out", unit: "px", reading: 6.4, record: 4.2 },
];
const { started_at, pause_ends_at } = nights.runFocusPause.imaging.run;
const [BEGAN, OURS]: [number, Begun] = [pause_ends_at - 900, { shot: started_at, list: 0 }];

/** M42's photograph has stopped so many seconds ago. The stars were 4.2 px wide when the camera was focused tonight. */
function pause(after: number, check: Check, change: (f: Facts, run: ImagingRun) => void = () => {}): Facts {
  const f = { ...structuredClone(nights.runFocusPause), online: true, now: BEGAN + after } as unknown as Facts;
  Object.assign(f.imaging!.run!, { focus: check, message: "" });
  f.imaging!.focus!.record = { tonight: { value: 4.2, at: BEGAN - 3600 }, earlier: { value: 3.1, at: BEGAN - 86_400 } };
  change(f, f.imaging!.run!);
  return f;
}
const finder = (stars: number) => (f: Facts) => void (f.session!.node!.stars = stars);
const state = (is: ImagingRun["state"]) => (_: Facts, run: ImagingRun) => {
  run.state = is;
  if (is !== "focus_pause") delete run.pause_ends_at;
};
/** A star that the console follows, with these widths since it was found. */
const star =
  (history: number[], found = false) =>
  (f: Facts) =>
    void Object.assign(f.imaging!.focus!.aid!, {
      stage: "fine",
      star: {
        ...nights.star.imaging.focus.aid.star,
        ...{ px: history.at(-1), best_px: Math.min(...history), held: history.length, history, found, passed: found },
      },
    });

/** What a phone makes of these answers of the console's, one after the other. */
const told = (answers: Facts[], begun = OURS, target = "M42") =>
  answers.reduce<Facts>(
    (was, is) => {
      const before = { ...is, imaging: was.imaging, goesOn: was.goesOn };
      return { ...is, goesOn: goesOn(before, is.imaging as ImagingView, target, begun) };
    },
    pause(-1, undefined, state("focus_check")),
  );
const answer = (...answers: Facts[]) => told(answers).goesOn?.why ?? null;

describe("a photograph that can't judge its focus", () => {
  it("goes on by itself after ten seconds where the camera was focused tonight and the sky is clear", () => {
    for (const [check, says] of [
      [FEW, "Too few stars to check the focus. It goes on."],
      [WIDE, "M42's glow makes its stars look wide. It goes on."],
    ] as const) {
      const at = (after: number) => told([pause(1, check), pause(after, check)]);
      expect([9.5, 10].map((after) => due(at(after)))).toEqual([false, true]);
      // It stays where it is, among what comes before the first photo.
      expect(stageNow(at(3))).toBe("shoot");
      expect(shootView(at(3))).toMatchObject({ quiet: true, line: says });
      expect(shootView(at(3)).more.map((a) => a.label)).toEqual(["Cancel", "Focus again"]);
      expect(lead(at(3), at(3).imaging!.run!)[1]).toMatchObject({ state: "now", words: "Couldn't tell" });
    }
  });

  it("asks where somebody has to look", () => {
    const night = (f: Facts) => void delete f.imaging!.focus!.record!.tonight;
    const failed = (_: Facts, run: ImagingRun) => void (run.message = "The focus check did not finish: no answer.");
    const wider = { ...WIDE!, reading: 6.8 };
    expect([
      answer(pause(1, FEW, night)),
      answer(pause(1, WIDE, night)),
      answer(pause(1, FEW, finder(9))),
      answer(pause(1, FEW, failed)),
      answer(pause(1, wider)),
      answer(pause(1, { ...WIDE!, reading: undefined })),
      answer(pause(1, { verdict: "no_record", unit: "px", reading: 6.4 })),
      told([pause(1, WIDE)], OURS, "M45").goesOn,
    ]).toEqual(Array(8).fill(null));
    expect(stageNow(told([pause(1, wider)]))).toBe("focus");
  });

  it("asks on every other phone, and when it was begun in the chat", () => {
    expect(told([pause(1, FEW)], { shot: started_at - 7200, list: 0 }).goesOn).toBeNull();
    expect(answer(pause(1, FEW, (_, run) => (run.by = "mcp")))).toBeNull();
  });

  it("goes on for a list that was begun on this phone", () => {
    const listed = (by: "page" | "mcp") =>
      pause(1, FEW, (f, run) => {
        run.by = "plan";
        f.plan = { by, state: "running", items: [] } as never;
      });
    const begun = { shot: 0, list: started_at - 3600 };
    const [stopped, on] = [told([listed("page")], begun), told([listed("page")], begun)];
    on.imaging!.run!.state = "solving";
    // Focusing again is on offer from then on as well: the list goes on after that.
    for (const f of [stopped, on])
      expect(shootView(f).more.map((a) => a.label)).toEqual(["End the night", "Change", "Focus again"]);
    for (const other of [
      told([listed("mcp")], begun),
      told([listed("page")], { shot: 0, list: 0 }),
      told([listed("page")], { shot: 0, list: started_at + 3600 }),
    ])
      expect(other.goesOn).toBeNull();
  });

  it("goes on at once where the phone was in a pocket meanwhile, unless a cloud has come", () => {
    expect(due(told([pause(240, FEW)]))).toBe(true);
    expect(due(told([pause(3, FEW), pause(240, FEW)]))).toBe(true);
    const f = told([pause(240, FEW)]);
    finder(3)(f);
    expect(due(f)).toBe(false);
  });

  it("leaves the say to whoever has come for the star since then, and not to a phone that was left there", () => {
    const f = told([pause(1, FEW), pause(12, FEW)]);
    const stopped = f.imaging!.run!.pause_ends_at! - 900;
    expect([null, stopped - 60, stopped + 3].map((came) => due(f, came))).toEqual([true, true, false]);
  });

  it("gives whoever was being asked until then the same ten seconds", () => {
    const cloud = pause(200, FEW, finder(4));
    expect([201, 211.5].map((after) => due(told([cloud, pause(201, FEW), pause(after, FEW)])))).toEqual([false, true]);
  });

  it("doesn't change its mind with every star in the finder", () => {
    expect(answer(pause(1, FEW, finder(10)), pause(2, FEW, finder(6)))).toBe("few");
    expect(answer(pause(1, FEW, finder(10)), pause(2, FEW, finder(6)), pause(3, FEW, finder(4)))).toBeNull();
  });

  it("leaves the focus to whoever is turning it, until it stops once more", () => {
    const [turned, still] = [star([6.4, 6.6, 7.4, 8.2, 9.3, 9.6]), star([6.4, 6.6, 6.1, 6.9, 6.3, 6.5])];
    expect(answer(pause(120, WIDE, still))).toBe("glow");
    // Another photo or two later the star has the same width again, and it is still theirs.
    const theirs = [pause(120, WIDE, turned), pause(125, WIDE, still)];
    expect(answer(...theirs)).toBeNull();
    expect(stageNow(told(theirs))).toBe("focus");
    const next = pause(400, WIDE, (_, run) => (run.pause_ends_at! += 390));
    expect(answer(...theirs, next)).toBe("glow");
  });

  it("is checked once more before a list goes on over somebody's turning", () => {
    const list = (_: Facts, run: ImagingRun) => void (run.by = "plan");
    const at = (left: number, history: number[], check = WIDE, who = list) =>
      checksFirst(pause(300 - left, check, (f, run) => (star(history)(f), who(f, run))));
    const [turned, still] = [
      [6.4, 6.6, 7.4, 8.2, 9.3, 9.6],
      [6.4, 6.6, 6.1, 6.9],
    ];
    expect([20, 8, 1, -1].map((left) => at(left, turned))).toEqual([false, true, true, false]);
    expect(at(5, still)).toBe(false);
    // With nothing to measure it by it would only stop again, and a photograph by itself waits.
    expect(at(5, turned, { verdict: "no_record", unit: "px" })).toBe(false);
    expect(at(5, turned, WIDE, () => {})).toBe(false);
  });

  it("says why until the first of its photos is taken", () => {
    const after = (...states: ImagingRun["state"][]) =>
      told([pause(1, WIDE), ...states.map((s) => pause(20, WIDE, state(s)))]);
    const putDown = told([pause(1, WIDE), pause(12, WIDE, (_, run) => void delete run.pause_ends_at)]);
    for (const f of [after("focus_pause"), putDown, after("solving"), after("solving", "centring")])
      expect(shootView(f).line).toBe("M42's glow makes its stars look wide. It goes on.");
    for (const f of [after("solving", "stacking"), after("slewing", "focus_check")]) expect(f.goesOn).toBeNull();
  });
});

describe("what a photograph asks about its focus", () => {
  const until = `It waits for you until ${clock(pause_ends_at)}.`;
  const says = (check: Check, change?: (f: Facts, run: ImagingRun) => void) => {
    const { title, line } = focusView(pause(1, check, change));
    return [title, line?.replace(until, "Until.")];
  };
  const elsewhere = (_: Facts, run: ImagingRun) => void (run.target.name = "M45");

  it("says how wide the stars are and were, and until when it waits", () => {
    expect(says(WIDE, elsewhere)).toEqual(["The stars have gone soft", "6.4 px, 4.2 when you focused. Until."]);
    const night = (f: Facts, run: ImagingRun) => {
      elsewhere(f, run);
      delete f.imaging!.focus!.record!.tonight;
    };
    expect(says(WIDE, night)[1]).toBe("6.4 px, 3.1 last night. Until.");
    const ring = { ...WIDE!, reading: undefined };
    expect(says(ring, elsewhere)[1]).toBe("Too wide to measure, 4.2 px when you focused. Until.");
    // With other optics the nights before say nothing any more.
    const changed = (f: Facts, run: ImagingRun) => {
      night(f, run);
      f.imaging!.focus!.record!.earlier!.set_aside = true;
    };
    expect(says(WIDE, changed)[1]).toBe("6.4 px. Until.");
  });

  it("blames the glow for as much as that does, and then checking again is of no use", () => {
    const view = (check: Check) => focusView(pause(1, check, star([6.4, 6.6, 6.1, 6.9])));
    expect(view(WIDE)).toMatchObject({
      title: "M42's glow makes its stars look wide",
      main: { deed: "run.anyway", label: "Photograph anyway" },
    });
    expect(view({ ...WIDE!, reading: 6.8 })).toMatchObject({
      title: "The stars have gone soft",
      main: { deed: "run.recheck" },
    });
    const sharp = star([8, 7.9, 7, 6, 5, 4.2, 3.8, 4.4, 5.2, 5, 4.3, 3.8, 3.8, 3.8], true);
    expect(focusView(pause(90, WIDE, sharp))).toMatchObject({ title: "In focus", main: { label: "Photograph M42" } });
    // The same where the star is not on show.
    const gone = (f: Facts) => void (f.imaging!.focus!.aid!.state = "ended");
    expect(shootView(pause(1, WIDE, gone)).main?.label).toBe("Photograph anyway");
    expect(shootView(pause(1, { ...WIDE!, reading: 6.8 }, gone)).main?.label).toBe("Refocus");
  });

  it("knows a cloud from too few stars, and both from a check that came to nothing", () => {
    expect(says(FEW)).toEqual(["Too few stars to judge the focus", "If it was sharp before, go ahead. Until."]);
    expect(says(FEW, finder(4))[1]).toBe("The finder has few too. Cloud or dew? Until.");
    const failed = (_: Facts, run: ImagingRun) => void (run.message = "The focus check did not finish: no answer.");
    expect(says(FEW, failed)[0]).toBe("The focus couldn't be checked");
  });
});
