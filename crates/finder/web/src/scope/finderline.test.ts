import { describe, expect, it } from "vitest";
import type { ImagingAlign, ImagingAlignCentre, ImagingView } from "../api";
import { aligning, cameraIn, instead, lined, lineWords, whyNot, toGo } from "./finderline";
import { engaged, type Facts, type View } from "./guide";

/** A finder of 12° by 9°, and a camera whose picture is 0.75° by 0.5° and lies in it turned to the left by 17°. */
const [WIDE, HIGH, PER_DEGREE] = [1456, 1088, 121.7];
const RELATION = { field: { width_arcsec: 2700, height_arcsec: 1800 }, angle_deg: 17 };
const NOW = 1_798_077_650;

const looks = (right: number, down: number): ImagingAlignCentre => ({
  x: WIDE / 2 + right,
  y: HIGH / 2 + down,
  finder_width: WIDE,
  finder_height: HIGH,
  right_deg: right / PER_DEGREE,
  up_deg: -down / PER_DEGREE,
  separation_deg: Math.hypot(right, down) / PER_DEGREE,
  on_frame: Math.abs(right) < WIDE / 2 && Math.abs(down) < HIGH / 2,
  middle: Math.abs(right) <= WIDE / 4 && Math.abs(down) <= HIGH / 4,
});
type Last = NonNullable<ImagingAlign["last"]>;
const photo = (last: Partial<Last>, at = NOW - 1): Last => ({
  frame_id: 9,
  at,
  outcome: "measured",
  done: false,
  ...last,
});
const running = (last?: Last): ImagingAlign => ({
  state: "running",
  since: NOW - 40,
  exposure_ms: 500,
  frames: last == null ? 0 : 9,
  last,
});

/** What the page knows once it has heard all of these answers, one after another. */
function facts(aligns: (ImagingAlign | undefined)[], relation: ImagingView["relation"] = RELATION): Facts {
  const seen = aligns.reduce<ReturnType<typeof lined>>((was, align) => lined(was, align), null);
  return {
    online: true,
    now: NOW,
    setup: null,
    status: null,
    session: null,
    imaging: { state: "ready", relation, align: aligns.at(-1) } as ImagingView,
    lined: seen,
  };
}
const at = (right: number, down: number, relation?: ImagingView["relation"]) =>
  facts([running(photo({ centre: looks(right, down) }))], relation);

describe("where the camera looks in the finder's picture", () => {
  it("lies there as large as it is, and turned as it is", () => {
    const { at: middle, corners } = cameraIn(at(100, -50, { ...RELATION, angle_deg: 90 }))!;
    expect(middle).toEqual([828, 494]);
    // Up in the camera is to the left in the finder, so its long side stands: 0.75° high and 0.5° wide.
    const [w, h] = [0.25 * PER_DEGREE, 0.375 * PER_DEGREE];
    const expected = [
      [828 - w, 494 + h],
      [828 - w, 494 - h],
      [828 + w, 494 - h],
      [828 + w, 494 + h],
    ];
    corners!.forEach((corner, i) => corner.forEach((v, j) => expect(v).toBeCloseTo(expected[i]![j]!, 6)));
  });

  it("turns to the left where the camera's up lies east of the finder's", () => {
    const { corners } = cameraIn(at(300, 0))!;
    const [topLeft, topRight] = corners!;
    // The top side rises to the right.
    expect(topLeft![1]).toBeGreaterThan(topRight![1]);
  });

  it("is round until it is known how the camera sits, and a mere spot until it is known how much that sees", () => {
    const round = cameraIn(at(300, 0, { field: RELATION.field }))!;
    expect(round.corners).toBeNull();
    expect(round.reach).toBeCloseTo(0.25 * PER_DEGREE, 6);
    expect(cameraIn(at(300, 0, {}))).toMatchObject({ corners: null, reach: null });
  });

  it("stays where it was for a shaken photo, and for no longer than ten seconds", () => {
    const missed = running(photo({ outcome: "not_solved", unsolved: 1 }));
    const good = (ago: number) => running(photo({ centre: looks(300, 0) }, NOW - ago));
    expect(cameraIn(facts([good(1)]))).toMatchObject({ at: [1028, 544], old: false });
    expect(cameraIn(facts([good(4), missed]))).toMatchObject({ at: [1028, 544], old: true });
    expect(cameraIn(facts([good(11), missed]))).toBeNull();
    // What was seen the last time the screws were turned says nothing about this time.
    expect(cameraIn(facts([{ ...good(4), since: NOW - 900 }, missed]))).toBeNull();
  });
});

describe("whether the two meet", () => {
  it("is so once the finder's middle is in the camera's picture, whichever way that lies in there", () => {
    // 0.36° to the right along the camera's long side is inside, and 0.27° across it is outside.
    const along = (deg: number, turn: number) => {
      const a = ((turn - 17) * Math.PI) / 180;
      return at(deg * PER_DEGREE * Math.cos(a), deg * PER_DEGREE * Math.sin(a));
    };
    expect(toGo(along(0.36, 0))).toBe(0);
    expect(toGo(along(0.39, 0))).toBeCloseTo(0.015, 3);
    expect(toGo(along(0.24, 90))).toBe(0);
    expect(toGo(along(0.36, 90))).toBeCloseTo(0.11, 3);
  });

  it("is not so yet where the console is content already", () => {
    const f = facts([running(photo({ centre: looks(72, 56), done: true }))]);
    expect(f.imaging!.align!.last!.centre!.middle).toBe(true);
    expect(toGo(f)).toBeGreaterThan(0.3);
    expect(lineWords(f).title).toMatch(/° apart$/);
  });

  it("goes by the console where nobody knows how much the camera sees", () => {
    expect(toGo(at(300, 0, {}))).toBe(0);
    expect(toGo(at(500, 0, {}))).toBeCloseTo(500 / PER_DEGREE, 6);
  });

  it("goes by the round where nobody knows how the camera sits", () => {
    expect(toGo(at(0.24 * PER_DEGREE, 0, { field: RELATION.field }))).toBe(0);
    expect(toGo(at(0.36 * PER_DEGREE, 0, { field: RELATION.field }))).toBeCloseTo(0.11, 6);
  });
});

describe("what is said while the screws are turned", () => {
  it("counts down until they meet", () => {
    expect(lineWords(at(-972, 0))).toEqual({ title: "7.6° apart", line: "Turn its screws until the two meet." });
    expect(lineWords(at(100, 0)).title).toBe("0.4° apart");
    // Nearly there is not there.
    expect(toGo(at(48.5, 0))).toBeLessThan(0.01);
    expect(lineWords(at(48.5, 0)).title).toBe("0.1° apart");
    expect(lineWords(at(10, 5))).toEqual({ title: "They meet" });
  });

  it("says what it is doing before the first photo is matched", () => {
    expect(lineWords(facts([running()]))).toEqual({ title: "Finding where the camera looks" });
    const once = facts([running(photo({ outcome: "not_solved", unsolved: 1 }))]);
    expect(lineWords(once).title).toBe("Finding where the camera looks");
  });

  it("says which of the two cameras sees nothing", () => {
    const blind = facts([running(photo({ outcome: "no_live_solve" }))]);
    expect(lineWords(blind).title).toBe("The finder can't match the stars");
    const dark = facts([running(photo({ outcome: "not_solved", unsolved: 3, error: "no stars found" }))]);
    expect(lineWords(dark).title).toBe("The camera's photos match nothing");
  });

  it("says why it is over when it ends by itself, and in the page's own words", () => {
    const over = (ended: ImagingAlign["ended"], error?: string) =>
      lineWords(facts([{ ...running(photo({ centre: looks(300, 0) })), state: "ended", ended, error }]));
    expect(over("failed", "Track is on; turn it off while the finder camera's screws are turned")).toEqual({
      title: "It has stopped",
      line: "The telescope is following something. It has to stand still for this.",
      over: true,
    });
    expect(over("failed", "USB transfer timed out").line).toBe("No more photos came from the camera. Check its cable.");
    expect(over("stopped").line).toBe("Somebody ended it on another phone or in the chat.");
    // Started anew, the telescope's computer has never heard of it, and nobody knows of anybody who ended it.
    expect(lineWords(facts([undefined]))).toEqual({ title: "It has stopped", over: true });
  });

  it("does not go on as if nothing were wrong while the telescope is out of reach", () => {
    expect(lineWords({ ...at(300, 0), online: false }).title).toBe("Can't reach the telescope");
  });
});

describe("whoever else wants the camera meanwhile", () => {
  const screen: View = {
    title: "On M42",
    tone: "plain",
    main: { deed: "run.start", label: "Photograph M42" },
    more: [],
  };

  it("hears who has it, how far that is, and how to get it back", () => {
    const f = at(-972, 0);
    expect(engaged(f)).toBe(true);
    expect(aligning(f)).toEqual({
      title: "The camera is busy",
      line: "The finder is being lined up, 7.6° to go.",
      tone: "plain",
      more: [{ deed: "finderline.stop", label: "Stop that" }],
    });
    expect(instead(f, screen)).toEqual(aligning(f));
  });

  it("hears no number that nobody knows, and none once they meet", () => {
    expect(aligning(facts([running()]))!.line).toBe("The finder is being lined up.");
    expect(aligning(at(10, 5))!.line).toBe("The finder is being lined up.");
  });

  it("has the screen as it was where the camera is not wanted, and once it is free", () => {
    const choose: View = { ...screen, main: { deed: "go.choose", label: "Another target" } };
    expect(instead(at(300, 0), choose)).toBe(choose);
    const free = facts([{ ...running(), state: "ended", ended: "stopped" }]);
    expect(engaged(free)).toBe(false);
    expect(aligning(free)).toBeNull();
    expect(instead(free, screen)).toBe(screen);
  });
});

it("says in its own words why it can't begin", () => {
  const theirs = [
    "Track is on; turn it off while the finder camera's screws are turned",
    "the imaging camera's field height is unknown: start the console with --focal-length-mm, or solve an imaging frame on the Image page",
    "the finder camera has no live solve",
    "this console has no imaging solver",
    "the imaging camera is held by the focus aid",
    "the scope node is not connected",
    "this scope node has no imaging service",
    "this scope node has no imaging camera",
    "the imaging camera is not answering: device gone",
  ];
  const ours = theirs.map(whyNot);
  expect(ours.slice(0, 3)).toEqual([
    "The telescope is following something. It has to stand still for this",
    "The camera has to match the stars once before this. Photograph something first",
    "The finder can't match the stars just now, and this can't be done without",
  ]);
  for (const words of ours) expect(words).not.toMatch(/console|node|solve|imaging|lease|Track|^$/);
  expect(new Set(ours).size).toBe(6);
  expect(whyNot("an exposure is in progress")).toBeNull();
});
