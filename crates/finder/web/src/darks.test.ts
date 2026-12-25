import { describe, expect, it } from "vitest";
import type { CalibrationMaster, CalibrationSet, ImagingRun, ImagingView } from "./api";
import {
  alikeFor,
  chilled,
  course,
  darkFor,
  darksNote,
  darksView,
  flatFor,
  haves,
  lastLength,
  paced,
  pictured,
  setBack,
  setNews,
  sideOf,
  standing,
  takingWords,
  type Known,
  type Side,
} from "./darks";
import { gear } from "./gear";
import {
  halfDone,
  nightBeside,
  road,
  shootView,
  stageNow,
  uncovered,
  type Chilling,
  type Facts,
  type Pace,
} from "./guide";
import nights from "./test/nights.json";

/** A moment of December 2026 by the clock on the wall, wherever these tests run. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime() / 1000;
const NOW = at(22, 20);
const stamp = (t: number) => new Date(t * 1000).toISOString().replace(/[-:]|\.\d+/g, "");

/** Darks of 12.5 s at gain 90 and -10 °C from Sunday evening, or flats, unless `more` says otherwise. */
const master = (kind: Side, more: Partial<CalibrationMaster> = {}): CalibrationMaster => ({
  id: `${kind}-${stamp(more.made_at ?? at(20, 21))}`,
  kind,
  made_at: at(20, 21),
  frames: 20,
  checked: true,
  gain: 90,
  offset: 60,
  binning: 1,
  set_temp_c: -10,
  temp_c: -10.1,
  exposure_ms: kind === "dark" ? 12_500 : 195,
  bad_pixels: kind === "dark" ? 812 : null,
  label: kind === "flat" ? "2026-12-20" : null,
  imaging_angle_deg: 40,
  model: "a camera",
  serial: "0001",
  width: 4944,
  height: 3284,
  origin_x: 0,
  origin_y: 0,
  bits: 16,
  bayer: "RGGB",
  ...more,
});

/** A camera night with the camera as those want it, and these masters. */
function facts(masters: CalibrationMaster[] = [], edit: (v: ImagingView, f: Facts) => void = () => {}): Facts {
  const { setup, status, session, imaging } = structuredClone(nights.focused) as unknown as Facts;
  const f: Facts = { setup, status, session: { ...session!, time: NOW }, imaging, online: true, now: NOW };
  const v = f.imaging!;
  Object.assign(v.camera!, { model: "a camera", serial: "0001", width: 4944, height: 3284, bits: 16, bayer: "RGGB" });
  Object.assign(v.settings!, { exposure_ms: 12_500, gain: 90, offset: 60, cooler_on: true, set_temp_c: -10 });
  v.settings!.roi = { x: 0, y: 0, width: 4944, height: 3284 };
  Object.assign(v.status!, { temp_c: -10.2, set_temp_c: -10 });
  v.run = undefined;
  v.calibration = { masters };
  edit(v, f);
  return f;
}
const view = (masters: CalibrationMaster[], edit?: (v: ImagingView) => void) => facts(masters, edit).imaging!;

/** A set that was begun two minutes ago. */
const setOf = (kind: Side, state: CalibrationSet["state"], more: Partial<CalibrationSet> = {}): CalibrationSet => ({
  id: `${kind}-${stamp(NOW - 120)}`,
  kind,
  state,
  wanted: 20,
  taken: 0,
  exposure_ms: kind === "dark" ? 12_500 : 1500,
  ...more,
});
const during = (set: CalibrationSet, masters: CalibrationMaster[] = [], edit: (v: ImagingView) => void = () => {}) =>
  facts(masters, (v) => {
    v.calibration!.set = set;
    edit(v);
  });

/** What is on the screen: its title, the line under it, and its buttons, the wide one last. */
const say = (f: Facts, side: Side, known?: Known) => {
  const { title, line, main, more, mild } = darksView(f, side, known);
  return [title, line, [...more, ...(main ? [main] : [])].map((a) => a.label).join(", "), ...(mild ? ["grey"] : [])];
};

describe("which darks suit the photos", () => {
  const cooled =
    (temp: number, set: number | null = temp) =>
    (v: ImagingView) => {
      Object.assign(v.settings!, { cooler_on: set != null, set_temp_c: set });
      v.status!.temp_c = temp;
    };
  it.each<[string, Partial<CalibrationMaster>, ((v: ImagingView) => void) | undefined, boolean]>([
    ["the same in everything", {}, undefined, true],
    ["a length a millisecond off", { exposure_ms: 12_501 }, undefined, true],
    ["another length", { exposure_ms: 12_502 }, undefined, false],
    ["another gain", { gain: 91 }, undefined, false],
    ["another offset", { offset: 50 }, undefined, false],
    ["no gain where the camera has one", { gain: null }, undefined, false],
    ["kept a degree warmer", { set_temp_c: -9 }, undefined, true],
    ["kept more than a degree warmer", { set_temp_c: -8.9 }, undefined, false],
    ["cooled, for a camera that is not", {}, cooled(-10, null), false],
    ["not cooled, for a camera that is", { set_temp_c: null }, undefined, false],
    ["neither cooled, eight degrees apart", { set_temp_c: null, temp_c: 12 }, cooled(4, null), true],
    ["neither cooled, more than eight apart", { set_temp_c: null, temp_c: 12.1 }, cooled(4, null), false],
    ["neither cooled, one not known", { set_temp_c: null, temp_c: null }, cooled(4, null), true],
    ["another camera", { serial: "0002" }, undefined, false],
    ["a camera that gives no number", { serial: null }, (v) => delete (v.camera as { serial?: string }).serial, true],
    ["read out two by two", {}, (v) => (v.settings!.binning = 2), false],
    ["part of the sensor", {}, (v) => (v.settings!.roi.width = 2000), false],
    [
      "the corner of a part, in pixels two by two",
      { width: 100, height: 50, origin_x: 10, origin_y: 5, binning: 2 },
      (v) => {
        v.settings!.binning = 2;
        v.settings!.roi = { x: 21, y: 11, width: 201, height: 101 };
      },
      true,
    ],
  ])("%s", (_, more, edit, suits) => {
    expect(darkFor(view([master("dark", more)], edit)) != null).toBe(suits);
  });

  it("takes those nearest in temperature, then the newest", () => {
    const [far, old, late] = [
      master("dark", { set_temp_c: -9.4, made_at: at(22, 19) }),
      master("dark", { set_temp_c: -10.2, made_at: at(2, 21) }),
      master("dark", { set_temp_c: -10.2, made_at: at(3, 21) }),
    ];
    expect(darkFor(view([far, old]))).toBe(old);
    expect(darkFor(view([late, far, old]))).toBe(late);
    // Two of the same second go by their names, as they do for the console.
    const twin = { ...late, id: `${late.id}-2` };
    expect(darkFor(view([twin, late]))).toBe(twin);
    expect(darkFor(view([late, twin]))).toBe(twin);
  });

  it("takes the newest flats, whatever they were taken with", () => {
    const other = master("flat", { gain: 200, exposure_ms: 3000, set_temp_c: null, made_at: at(21, 7) });
    expect(flatFor(view([other, master("flat"), master("dark", { made_at: at(22, 7) })]))).toBe(other);
    expect(flatFor(view([{ ...other, binning: 2 }, master("flat")]))?.made_at).toBe(at(20, 21));
    expect(flatFor(view([master("dark")]))).toBeNull();
  });
});

describe("before any are taken", () => {
  it("says what they are missing for", () => {
    const take = "Cover the telescope. 20 dark photos take about 5 min.";
    expect(say(facts(), "dark")).toEqual(["No darks for 12.5 s photos", take, "Take darks"]);
    expect(say(facts([master("dark", { gain: 200 })]), "dark")[0]).toBe("No darks at gain 90");
    expect(say(facts([master("dark", { set_temp_c: -20 })]), "dark")[0]).toBe("No darks at −10 °C");
    expect(say(facts([master("dark", { offset: 10 })]), "dark")[0]).toBe("No darks for these settings");
  });

  it("cools the camera first, or takes them warm", () => {
    const warm = facts([], (v) => Object.assign(v.settings!, { cooler_on: false, set_temp_c: null }));
    expect(say(warm, "dark")).toEqual([
      "No darks for 12.5 s photos",
      "They have to be as cold as the photos they are for.",
      "Take them warm, Cool to −10 °C",
    ]);
    // With some for the cold already, it is the cooling that is missing.
    warm.imaging!.calibration!.masters = [master("dark")];
    expect(say(warm, "dark")).toEqual([
      "Darks from Sunday",
      "For 12.5 s photos at gain 90 and −10 °C. They fit once the camera is that cold.",
      "Take warm ones, Cool to −10 °C",
    ]);
    expect(standing(warm, "dark")).toBe("Sunday");
    // Not those of another cold, or of another length.
    warm.imaging!.settings!.set_temp_c = -20;
    expect(say(warm, "dark").slice(1)).toEqual([
      "They have to be as cold as the photos they are for.",
      "Take them warm, Cool to −20 °C",
    ]);
    expect(standing(warm, "dark")).toBe("None without cooling");
    // And a camera that cannot be cooled needs them for each season.
    const summer = facts([master("dark", { set_temp_c: null, temp_c: 25 })], (v) => {
      v.camera!.cooler = false;
      Object.assign(v.settings!, { cooler_on: false, set_temp_c: null });
      v.status!.temp_c = -2;
    });
    expect(say(summer, "dark").slice(0, 3)).toEqual([
      "No darks at −2 °C",
      "Cover the telescope. 20 dark photos take about 5 min.",
      "Take darks",
    ]);
  });

  it("says for which photos there are some", () => {
    const some = [master("dark", { exposure_ms: 1000 }), master("dark", { exposure_ms: 2000 })];
    expect(say(facts(some), "dark")).toEqual([
      "No darks for 12.5 s photos",
      "Cover the telescope. 20 dark photos take about 5 min. You have them for 1 and 2 s photos.",
      "Take darks",
    ]);
    expect(standing(facts(some), "dark")).toBe("None for 12.5 s");
  });

  it("waits with both until the camera is as cold as it is to be", () => {
    const cooling = facts([], (v) => (v.status!.temp_c = 3.2));
    expect(say(cooling, "dark")).toEqual([
      "No darks for 12.5 s photos",
      "The camera is at 3 °C and has to be at −10 °C first. Cover the telescope meanwhile.",
      "",
    ]);
    expect(say(cooling, "flat")).toEqual(["No flats yet", "The camera is at 3 °C and has to be at −10 °C first.", ""]);
    // The console takes them within a degree.
    expect(
      say(
        facts([], (v) => (v.status!.temp_c = -9)),
        "dark",
      )[2],
    ).toBe("Take darks");
  });

  /** The camera at one moment after another: how warm it is, and at what second. */
  const cool = (seen: [temp: number, second: number][], set = -10) => {
    let chilling: Chilling | null = null;
    const f = facts([], (v) => (v.settings!.set_temp_c = set));
    for (const [temp, s] of seen) {
      f.imaging!.status!.temp_c = temp;
      chilling = chilled(chilling, f.imaging!, NOW + s);
    }
    return { ...f, now: NOW + seen.at(-1)![1], chilling };
  };

  it("says how long that takes, once it can be told", () => {
    const first = "The camera is at 8 °C and has to be at −10 °C first.";
    expect(say(cool([[8, 0]]), "flat")[1]).toBe(first);
    // Two degrees in a minute: another 15 to go.
    const seen: [number, number][] = [
      [10, 0],
      [9, 30],
      [8, 60],
    ];
    expect(say(cool(seen), "flat")[1]).toBe(`${first} That takes about 9 min.`);
    expect(say(cool([...seen, [8, 100]]), "flat")[1]).toBe(`${first} That takes about 8 min.`);
    expect(say(cool([...seen, [-8.6, 560]]), "dark")[1]).toBe(
      "The camera is at −9 °C and has to be at −10 °C first. That takes about 1 min. Cover the telescope meanwhile.",
    );
    // Told to be colder still, or not to be cooled, it begins again.
    const [before, colder] = [cool(seen).chilling!, cool([[8, 0]], -20).imaging!];
    expect(chilled(before, colder, NOW + 70)).toMatchObject({ to: -20, first: [28, NOW + 70] });
    expect(chilled(before, { ...colder, settings: { ...colder.settings!, cooler_on: false } }, NOW)).toBeNull();
  });

  it("is content with less where it gets no colder", () => {
    const warm: [number, number][] = [
      [2, 0],
      [-6.1, 300],
      [-6.3, 410],
    ];
    expect(say(cool(warm), "dark")[2]).toBe("");
    const stuck = cool([...warm, [-6.4, 421]]);
    expect(say(stuck, "dark")).toEqual([
      "No darks for 12.5 s photos",
      "The camera has to be at −10 °C first, and gets no colder than −6 °C.",
      "Stay at −6 °C",
    ]);
    expect(say(stuck, "flat").slice(1)).toEqual([
      "The camera has to be at −10 °C first, and gets no colder than −6 °C.",
      "Stay at −6 °C",
    ]);
    // On a night that is colder than it is set to.
    expect(
      say(
        cool([
          [-15, 0],
          [-15, 130],
        ]),
        "flat",
      ).slice(1),
    ).toEqual(["The camera has to be at −10 °C first, and gets no warmer than −15 °C.", "Stay at −15 °C"]);
    // Flats that wait were taken at that, and so have their darks to be.
    stuck.imaging!.calibration!.set = setOf("flat", "needs_darks", { taken: 20 });
    expect(say(stuck, "flat")[2]).toBe("Drop these flats");
  });

  it("says how to take flats", () => {
    expect(say(facts(), "flat")).toEqual([
      "No flats yet",
      "Stretch a white cloth over the open tube and point it at an even, steady light: the sky by day, away from the Sun, or a panel. Right after that it needs the cover.",
      "Take flats",
    ]);
  });

  it("has nothing to take them with while the camera is away", () => {
    const away = facts([], (v) =>
      Object.assign(v, { state: "error", error: "the link was lost", settings: undefined }),
    );
    expect(say(away, "dark")).toEqual(["Camera not ready", "The link was lost.", ""]);
  });
});

describe("while they are taken", () => {
  /** The same set at one moment after another: how many photos are in, and at what second. */
  const follow = (set: CalibrationSet, seen: [taken: number, second: number][]) => {
    let pace: Pace | null = null;
    for (const [n, s] of seen)
      pace = paced(pace, { ...set, [set.state === "flat_darks" ? "darks_taken" : "taken"]: n }, NOW + s);
    const [taken, second] = seen.at(-1)!;
    const f = during({ ...set, [set.state === "flat_darks" ? "darks_taken" : "taken"]: taken });
    return { ...f, now: NOW + second, pace };
  };

  it("says how long it takes, from what a photo usually takes and then from how they come in", () => {
    const darks = setOf("dark", "frames");
    expect(say(follow(darks, [[0, 0]]), "dark")).toEqual([
      "5 min left",
      "Taking the first of 20 darks. Keep it covered.",
      "Cancel",
    ]);
    // 15 s was the guess. They come in every 20 s.
    const slow = follow(darks, [
      [0, 0],
      [1, 20],
      [5, 100],
      [10, 200],
    ]);
    expect(say(slow, "dark").slice(0, 2)).toEqual(["3 min left", "10 of 20 darks. Keep it covered."]);
    const { from, to } = course(slow)!;
    expect(from).toBeGreaterThan(NOW - 10);
    expect(from).toBeLessThan(NOW + 20);
    expect(to - slow.now).toBeGreaterThan(180);
    expect(to - slow.now).toBeLessThan(200);
    // Between two photos the end stays where it is, and one that takes longer moves it on.
    expect(course({ ...slow, now: slow.now + 10 })!.to).toBeCloseTo(to, 5);
    expect(course({ ...slow, now: slow.now + 60 })!.to).toBeGreaterThan(to + 30);
    expect(darksView({ ...follow(darks, [[19, 0]]), now: NOW + 99 }, "dark").title).toBe("1 s left");
  });

  it("begins to count again for the darks of the flats", () => {
    const flats = setOf("flat", "frames", { taken: 20 });
    const before = paced(paced(null, flats, NOW), { ...flats, taken: 20 }, NOW + 80);
    const theirs = setOf("flat", "flat_darks", { taken: 20, darks_taken: 0 });
    expect(paced(before, theirs, NOW + 200)).toMatchObject({ first: [0, NOW + 200], last: [0, NOW + 200] });
    // Of another set it knows nothing either, nor of one that is over.
    expect(paced(before, setOf("dark", "offset"), NOW + 200)?.last).toEqual([0, NOW + 200]);
    expect(paced(before, setOf("flat", "needs_darks"), NOW + 200)).toBeNull();
    expect(paced(before, undefined, NOW)).toBeNull();
  });

  it("says each part of the flats", () => {
    const search = during(setOf("flat", "search"), [], (v) => (v.frame = { ...v.frame!, exposure_ms: 1000 }));
    expect(say(search, "flat")).toEqual(["Measuring the light", "Keep it even and steady.", "Cancel"]);
    search.imaging!.frame!.exposure_ms = 30_000;
    expect(say(search, "flat")[1]).toBe("There isn't much here, so it tries 30 s.");
    expect(say(follow(setOf("flat", "frames"), [[12, 0]]), "flat")).toEqual([
      "32 s left",
      "12 of 20 flats. The light is right, so leave it as it is.",
      "Cancel",
    ]);
    expect(say(follow(setOf("flat", "flat_darks", { taken: 20 }), [[7, 0]]), "flat")).toEqual([
      "52 s left",
      "7 of 20 darks for the flats. Keep it covered.",
      "Cancel",
    ]);
    expect(say(follow(setOf("dark", "frames"), [[20, 0]]), "dark")).toEqual([
      "Putting them together",
      "All 20 are in.",
      // There is nothing left to stop.
      "",
    ]);
  });

  it("says in one line elsewhere what goes on", () => {
    expect(takingWords(setOf("dark", "frames", { taken: 7 }))).toBe("Taking darks, 7 of 20");
    expect(takingWords(setOf("flat", "search"))).toBe("Taking flats");
    expect(takingWords(setOf("flat", "frames", { taken: 3 }))).toBe("Taking flats, 3 of 20");
    expect(takingWords(setOf("flat", "flat_darks", { taken: 20, darks_taken: 4 }))).toBe(
      "Darks for the flats, 4 of 20",
    );
  });
});

describe("the camera's last photo", () => {
  const frame = (id: number, purpose: string, preview?: string) => ({
    id,
    purpose,
    preview,
    state: "saved",
    exposure_ms: 1,
  });
  const seen = (id: number, purpose: string) => ({ id, src: `/api/imaging/frames/${id}/preview.jpg`, purpose });
  const with_ = (set: CalibrationSet | undefined, id: number, purpose: string, there = false) =>
    facts([], (v) => {
      v.frame = frame(id, purpose, there ? seen(id, purpose).src : undefined) as ImagingView["frame"];
      if (set != null) v.calibration!.set = set;
    });

  it("is the one before that which is being taken", () => {
    expect(pictured(with_(undefined, 40, "light", true), null)).toEqual(seen(40, "light"));
    expect(pictured(with_(setOf("dark", "frames", { taken: 3 }), 45, "dark"), null)).toEqual(seen(44, "dark"));
    expect(pictured(with_(setOf("dark", "done", { taken: 20 }), 61, "dark", true), null)).toEqual(seen(61, "dark"));
    const theirs = setOf("flat", "flat_darks", { taken: 20, darks_taken: 1 });
    expect(pictured(with_(theirs, 90, "dark"), null)).toEqual(seen(89, "dark"));
  });

  it("stays while there is none yet, for as long as the console keeps it", () => {
    const before = seen(40, "light");
    expect(pictured(with_(setOf("dark", "offset"), 41, "dark"), before)).toBe(before);
    expect(pictured(with_(setOf("dark", "frames"), 47, "dark"), before)).toBe(before);
    expect(pictured(with_(setOf("dark", "frames"), 48, "dark"), before)).toBeNull();
    // The console counts from the beginning again after it was switched off.
    expect(pictured(with_(undefined, 2, "light"), before)).toBeNull();
    expect(pictured(with_(setOf("dark", "offset"), 41, "dark"), null)).toBeNull();
  });

  it("is none of the star that is being focused", () => {
    const f = with_(undefined, 41, "focus", true);
    f.imaging!.focus = { unit: "px", aid: { state: "running", check: false } } as unknown as ImagingView["focus"];
    expect(pictured(f, null)).toBeNull();
    expect(pictured(f, seen(40, "light"))).toEqual(seen(40, "light"));
  });
});

describe("when they are done", () => {
  const dark = master("dark", { id: `dark-${stamp(NOW - 120)}`, made_at: NOW - 5 });
  const flat = master("flat", { id: `flat-${stamp(NOW - 120)}`, made_at: NOW - 5 });

  it("goes on to the next thing", () => {
    expect(say(during(setOf("dark", "done"), [dark]), "dark")).toEqual([
      "Darks are done",
      "Your 12.5 s photos use them from now on. The cover can come off.",
      "Take new darks, Remove them, Choose a target",
    ]);
    expect(say(during(setOf("flat", "done"), [dark, flat]), "flat")).toEqual([
      "Flats are done",
      "Every photo uses them from now on. The cover can come off.",
      "Take new flats, Remove them, Choose a target",
    ]);
    // A camera that has not been focused tonight is no further than that. With the cover on nothing begins by itself.
    const early = during(setOf("dark", "done"), [dark]);
    early.setup!.steps.find((s) => s.id === "imaging_focus")!.state = "not_done";
    early.imaging!.focus = undefined;
    expect(darksView(early, "dark").main).toEqual({ deed: "go.focus", label: "Focus the camera" });
  });

  it("takes the darks as well while it is covered", () => {
    const f = during(setOf("flat", "done"), [flat]);
    const line = "Every photo uses them from now on. Leave it covered: there are no darks for 12.5 s photos yet.";
    expect(say(f, "flat")).toEqual(["Flats are done", line, "Take new flats, Remove them, Take darks too"]);
    // Not warm ones, though, that nobody asked for.
    f.imaging!.settings!.cooler_on = false;
    expect(say(f, "flat")).toEqual(["Flats are done", line, "Take new flats, Remove them, Go on to darks"]);
    Object.assign(f.imaging!, { settings: { ...f.imaging!.settings!, cooler_on: true }, status: { temp_c: 5 } });
    expect(say(f, "flat")[2]).toBe("Remove them, Go on to darks");
    // Those for the cold will do, too, once it is that cold.
    f.imaging!.settings!.cooler_on = false;
    f.imaging!.calibration!.masters.push(master("dark"));
    expect(say(f, "flat")[1]).toBe("Every photo uses them from now on. The cover can come off.");
  });

  it("is news for an hour, or until it has been read, and then they are simply there", () => {
    const f = during(setOf("dark", "done"), [dark]);
    const news = { id: `${dark.id} done`, words: "The 12.5 s darks are done" };
    expect(setNews(f)).toEqual(news);
    const plain = [
      "Darks from earlier tonight",
      "For 12.5 s photos at gain 90 and −10 °C.",
      "Remove them, Take new darks",
      "grey",
    ];
    expect(say(f, "dark", { sideSeen: news.id })).toEqual(plain);
    expect(say(f, "dark", { sideSeen: `dark-${stamp(NOW - 9000)} done` })[0]).toBe("Darks are done");
    // The hour begins when they are done: those of long photos may take longer than that, and the darks of flats may
    // come late.
    expect(setNews({ ...f, now: NOW + 3500 })).not.toBeNull();
    const late = { ...master("flat"), id: `flat-${stamp(NOW - 120)}`, made_at: NOW + 7000 };
    expect(setNews({ ...during(setOf("flat", "done"), [late]), now: NOW + 7100 })?.words).toBe("The flats are done");
    f.now += 3600;
    expect(setNews(f)).toBeNull();
    expect(say(f, "dark")).toEqual(plain);
  });

  it("is none of those that were removed since", () => {
    const f = during(setOf("dark", "done"));
    expect(setNews(f)).toBeNull();
    expect(say(f, "dark")[0]).toBe("No darks for 12.5 s photos");
  });

  it("says so where the ones before them are still used", () => {
    // Nothing cools the camera, and tonight it is as cold again as on Sunday.
    const uncooled = (v: ImagingView) => {
      Object.assign(v.settings!, { cooler_on: false, set_temp_c: null });
      Object.assign(v, { camera: { ...v.camera!, cooler: false }, status: { temp_c: 4 } });
    };
    const [old, mine] = [master("dark", { set_temp_c: null, temp_c: 4 }), { ...dark, set_temp_c: null, temp_c: 7 }];
    const f = during(setOf("dark", "done"), [old, mine], uncooled);
    expect(say(f, "dark")).toEqual([
      "Darks are done",
      "Your 12.5 s photos still use the ones from Sunday: the camera is nearer to their temperature now. The cover can come off.",
      "Take new darks, Choose a target",
    ]);
  });

  it("goes on although the camera is no longer as cold as it was", () => {
    const f = during(setOf("dark", "done"), [dark], (v) => (v.status!.temp_c = -7));
    expect(say(f, "dark")[2]).toBe("Remove them, Choose a target");
  });

  it("says when they were taken, by day as well", () => {
    const when = (made_at: number, now = NOW, kind: Side = "dark") =>
      standing({ ...facts([master(kind, { made_at })]), now }, kind);
    expect(when(at(20, 21))).toBe("Sunday");
    expect(when(at(22, 15))).toBe("Today");
    expect(when(at(21, 15))).toBe("Last night");
    expect(when(at(22, 6, 40), at(22, 8), "flat")).toBe("Today");
    expect(when(at(22, 1), at(22, 2))).toBe("Earlier tonight");
    expect(when(at(2, 21))).toMatch(/2/);
    expect(standing(facts(), "dark")).toBe("None yet");
    expect(standing(facts([master("dark")]), "flat")).toBe("None yet");
  });

  it("says so when light got in while they were taken", () => {
    expect(say(facts([master("dark", { checked: false })]), "dark")[1]).toBe(
      "For 12.5 s photos at gain 90 and −10 °C. Light seemed to get in while they were taken.",
    );
    expect(say(facts([master("flat", { checked: false })]), "flat")[1]).toBe(
      "They fit until the camera is turned or taken out, or its filter is changed. Light seemed to get in while their darks were taken.",
    );
  });

  it("wants new flats once the camera has turned", () => {
    const mine = master("flat");
    const turned = facts([mine], (v) => {
      v.calibration!.match = {
        frame: 9,
        dark: null,
        flat: mine.id,
        bad_pixels: null,
        missing: ["dark"],
        flat_turned_deg: 12.3,
      };
    });
    const words = [
      "The camera has turned 12°",
      "Its flats were taken before that and no longer fit. Photos still use them until there are new ones, or these are removed.",
      "Remove them, Take new flats",
    ];
    expect(say(turned, "flat")).toEqual(words);
    // Also where it was turned within the hour.
    Object.assign(mine, { id: `flat-${stamp(NOW - 120)}`, made_at: NOW - 5 });
    turned.imaging!.calibration!.match!.flat = mine.id;
    turned.imaging!.calibration!.set = setOf("flat", "done");
    expect(say(turned, "flat")).toEqual(words);
    turned.imaging!.calibration!.set = undefined;
    Object.assign(mine, { made_at: at(20, 21) });
    // The new ones are not the ones that the last photo was too far turned for.
    turned.imaging!.calibration!.masters.push(master("flat", { made_at: at(22, 17, 30) }));
    expect(say(turned, "flat")[0]).toBe("Flats from earlier tonight");
  });

  it("wants new flats once the optics have changed", () => {
    const old = master("flat", { set_aside: true });
    const f = facts([master("dark"), old]);
    const words = [
      "These flats no longer fit",
      "They are from before the optics changed, so photos go without. Stretch a white cloth over the open tube and point it at an even, steady light: the sky by day, away from the Sun, or a panel. Right after that it needs the cover.",
      "Remove them, Take new flats",
    ];
    expect(flatFor(f.imaging!)).toBeNull();
    expect(say(f, "flat")).toEqual(words);
    // It offers them where it offers missing ones.
    expect(sideOf(f, null)).toBe("flat");
    expect(standing(f, "flat")).toBe("No longer fit");
    expect(haves(f)).toBe("Darks yes, flats from before the optics changed");
    // Also where they were taken within the hour: that they are done is no news any more.
    Object.assign(old, { id: `flat-${stamp(NOW - 120)}`, made_at: NOW - 5 });
    f.imaging!.calibration!.set = setOf("flat", "done");
    expect(setNews(f)).toBeNull();
    expect(say(f, "flat")).toEqual(words);
    // New ones count at once. Of old ones for another size of photo nothing is said.
    f.imaging!.calibration!.masters.push(master("flat", { made_at: at(22, 17, 30) }));
    f.imaging!.calibration!.set = undefined;
    expect(say(f, "flat")[0]).toBe("Flats from earlier tonight");
    expect(standing(f, "flat")).toBe("Earlier tonight");
    expect(haves(f)).toBe("Darks yes, flats yes");
    expect(standing(facts([master("flat", { set_aside: true, binning: 2 })]), "flat")).toBe("None yet");
  });
});

describe("when they come to nothing", () => {
  // Every sentence the console has for it.
  const dark = "against an offset level of 160";
  it.each<[Side, string, string, string]>([
    [
      "dark",
      "the camera is not covered: its shortest exposure reads 40% of full scale",
      "The telescope isn't covered",
      "Try again",
    ],
    [
      "dark",
      `the darks are not dark: one reads 200 ${dark}; cover the telescope`,
      "Light is getting in",
      "Take them anyway, Try again",
    ],
    [
      "dark",
      "the darks are not dark: one holds 900 more bright samples than the offset frame; cover the telescope",
      "Light is getting in",
      "Take them anyway, Try again",
    ],
    [
      "dark",
      "the sensor is at -8.4 °C, not yet at its set temperature -10.0 °C",
      "The camera wasn't cold enough",
      "Try again",
    ],
    ["dark", "the imaging settings changed during the set", "The camera's settings changed", "Try again"],
    ["flat", "the flat is too dim: 30.0 s reads 3% of full scale; is the panel lit?", "Not enough light", "Try again"],
    [
      "flat",
      "the flat is too bright: its shortest exposure reads 97% of full scale; dim the panel",
      "Too much light",
      "Try again",
    ],
    [
      "flat",
      "the flat's level does not rise with the exposure: 40% at 1.0 s and 41% at 2.0 s",
      "The light isn't steady",
      "Try again",
    ],
    [
      "flat",
      "no exposure put the flat between 40 and 50% of full scale in 8 tries; is the panel steady?",
      "The light isn't steady",
      "Try again",
    ],
    [
      "flat",
      "a flat reads 62% of full scale, outside 40 to 50; is the panel steady?",
      "The light isn't steady",
      "Try again",
    ],
    ["dark", "the camera did not answer", "The darks came to nothing", "Try again"],
  ])("%s: %s", (side, error, title, buttons) => {
    const f = during(setOf(side, "failed", { error, not_dark: /dark:|covered/.test(error) }));
    const [said, , offered] = say(f, side);
    expect([said, offered]).toEqual([title, buttons]);
    // The other of the two has nothing to do with it.
    expect(say(f, side === "dark" ? "flat" : "dark")[0]).toMatch(/^No /);
    // Nor has whoever has read it and gone on.
    expect(say(f, side, { sideSeen: setNews(f)!.id })[0]).toMatch(/^No /);
    expect(setNews(f)!.words).toBe(`The ${side}s came to nothing`);
    // Tomorrow nobody asks what went wrong.
    expect(say({ ...f, now: f.now + 86_400 }, side)[0]).toMatch(/^No /);
  });

  it("takes none anyway where the cover was left off", () => {
    const lit = `the darks are not dark: one reads 29491 ${dark}; cover the telescope`;
    const open = ["The telescope isn't covered", "Put the cover on, then try again."];
    expect(say(during(setOf("dark", "failed", { error: lit, not_dark: true })), "dark")).toEqual([
      ...open,
      "Try again",
    ]);
    const theirs = during(setOf("flat", "needs_darks", { taken: 20, error: lit, not_dark: true }));
    expect(say(theirs, "flat")).toEqual([...open, "Drop these flats, Try again"]);
    // It goes by how much light the camera can take: 40 is a lot of 4096, and nothing of 65536.
    const faint = during(setOf("dark", "failed", { error: `the darks are not dark: one reads 210 ${dark}` }));
    expect(say(faint, "dark")[0]).toBe("Light is getting in");
    faint.imaging!.camera!.bits = 12;
    expect(say(faint, "dark")[0]).toBe("The telescope isn't covered");
  });

  it("says nothing of it where the photos are of another length by now", () => {
    const mine = master("dark", { exposure_ms: 3000 });
    const f = during(setOf("dark", "failed", { error: "the camera did not answer" }), [mine]);
    f.imaging!.settings!.exposure_ms = 3000;
    expect(say(f, "dark")[0]).toBe("Darks from Sunday");
  });

  it("waits for the cold where that was the reason", () => {
    const error = "the sensor is at -8.4 °C, not yet at its set temperature -10.0 °C";
    // By now it is cold enough.
    expect(say(during(setOf("dark", "failed", { error })), "dark")[1]).toBe(
      "It was at −8.4 °C and has to stay within a degree of −10 °C.",
    );
    const f = during(setOf("dark", "failed", { error }), [], (v) => (v.status!.temp_c = -8.4));
    expect(say(f, "dark")).toEqual([
      "No darks for 12.5 s photos",
      "The camera is at −8 °C and has to be at −10 °C first. Cover the telescope meanwhile.",
      "",
    ]);
  });

  it("keeps the flats while their darks go wrong", () => {
    const waiting = during(setOf("flat", "needs_darks", { taken: 20 }));
    expect(say(waiting, "flat")).toEqual([
      "Now cover the telescope",
      "The flats need 20 dark photos of their own. That takes about 1 min.",
      "Drop these flats, Take their darks",
    ]);
    const lit = `the darks are not dark: one reads 200 ${dark}; cover the telescope`;
    const again = during(setOf("flat", "needs_darks", { taken: 20, error: lit, not_dark: true }));
    expect(say(again, "flat")[0]).toBe("Light is getting in");
    expect(say(again, "flat")[2]).toBe("Take them anyway, Drop these flats, Try again");
    // Too warm it takes none, not even anyway.
    again.imaging!.status!.temp_c = -5;
    expect(say(again, "flat")).toEqual([
      "Light is getting in",
      "The camera is at −5 °C and has to be at −10 °C first.",
      "Drop these flats",
    ]);
    // Whoever comes back to it later begins at the cover again, however late.
    again.imaging!.status!.temp_c = -10;
    expect(say(again, "flat", { sideSeen: setNews(again)!.id })[0]).toBe("Now cover the telescope");
    expect(say({ ...again, now: NOW + 9000 }, "flat")[0]).toBe("Now cover the telescope");
  });

  it("says what has to be set back before the flats can have them", () => {
    const f = during(setOf("flat", "needs_darks", { taken: 20 }));
    const { imaging: v } = f;
    const had = alikeFor(v!, v!.calibration!.set!);
    expect(had).toEqual({ id: v!.calibration!.set!.id, gain: 90, offset: 60, set_temp_c: -10 });
    expect(setBack(v!, had)).toBeNull();
    expect(say(f, "flat", { alike: had })[0]).toBe("Now cover the telescope");

    Object.assign(v!.settings!, { gain: 120, cooler_on: false });
    expect(setBack(v!, had)).toEqual({ gain: 90, cooler_on: true, set_temp_c: -10 });
    expect(say(f, "flat", { alike: had })).toEqual([
      "The camera is set differently now",
      "The flats were taken at gain 90 and at −10 °C. Their darks have to be, too.",
      "Drop these flats, Set it back",
    ]);
    expect(darksNote(v!, had)).toBe(
      "The flats still need their darks, and those have to be taken at gain 90 and at −10 °C.",
    );
    // Taken without cooling, they need them without.
    Object.assign(v!.settings!, { gain: 90, cooler_on: true });
    const warm = { ...had, set_temp_c: null };
    expect(setBack(v!, warm)).toEqual({ cooler_on: false });
    expect(say(f, "flat", { alike: warm })[1]).toBe(
      "The flats were taken without cooling. Their darks have to be, too.",
    );
    // Of other flats it says nothing about these, and nothing at all once there are none.
    expect(setBack(v!, { ...warm, id: "flat-20261220T150000Z" })).toBeNull();
    v!.calibration!.set!.state = "done";
    expect(setBack(v!, warm)).toBeNull();
  });
});

describe("while something else has the camera", () => {
  const busy = (masters: CalibrationMaster[] = [], more: Partial<ImagingRun> = {}) =>
    facts(masters, (v) => {
      const run = structuredClone(nights.runStacking.imaging.run) as unknown as ImagingRun;
      v.run = { ...run, target: { ...run.target, name: "M42" }, ...more };
    });

  it("takes nothing, and tells nobody to cover the telescope", () => {
    expect(say(busy(), "dark")).toEqual([
      "No darks for 12.5 s photos",
      "They can wait until M42 is done. The telescope has to be covered for them.",
      "",
    ]);
    expect(say(busy(), "flat")).toEqual(["No flats yet", "They can wait until M42 is done.", ""]);
    expect(say(busy([], { by: "plan" }), "flat")[1]).toBe("They can wait until tonight's list is done.");
    // The length the camera is set to may be the photograph's own.
    expect(say(busy([master("dark"), master("flat")]), "dark")).toEqual([
      "Darks from Sunday",
      "For 12.5 s photos at gain 90 and −10 °C.",
      "",
    ]);
    expect(say(busy([master("flat")]), "flat")).toEqual([
      "Flats from Sunday",
      "They fit until the camera is turned or taken out, or its filter is changed.",
      "",
    ]);
    const waiting = busy();
    waiting.imaging!.calibration!.set = setOf("flat", "needs_darks", { taken: 20 });
    expect(say(waiting, "flat")).toEqual([
      "The flats need their darks",
      "That can wait until M42 is done. The telescope has to be covered for it.",
      "",
    ]);
  });

  it("can still do without flats that no longer fit", () => {
    const mine = master("flat");
    const f = busy([mine]);
    const match = { dark: null, flat: mine.id, bad_pixels: null, missing: [], flat_turned_deg: 12.3 };
    f.imaging!.calibration!.match = match;
    expect(say(f, "flat")).toEqual([
      "The camera has turned 12°",
      expect.stringContaining("no longer fit") as string,
      "Remove them",
    ]);
  });

  it("can wait for new flats after the optics changed", () => {
    expect(say(busy([master("flat", { set_aside: true })]), "flat")).toEqual([
      "These flats no longer fit",
      "They are from before the optics changed, so photos go without. New ones can wait until M42 is done.",
      "",
    ]);
  });

  it("leaves the cooling as it is", () => {
    const cool = (f: Facts) => gear(f).find((row) => row.act?.deed === "camera.cool");
    const warm = facts([], (v) => (v.settings!.cooler_on = false));
    expect(cool(warm)).toBeDefined();
    expect(cool(during(setOf("dark", "frames"), [], (v) => (v.settings!.cooler_on = false)))).toBeUndefined();
    const photograph = busy();
    photograph.imaging!.settings!.cooler_on = false;
    expect(cool(photograph)).toBeUndefined();
  });
});

describe("darks for the photos there are", () => {
  /** The camera is set to 12.5 s, and the last photograph's own photos were shorter. */
  const photographed =
    (each: number, more: Partial<NonNullable<ImagingView["stack"]>> = {}) =>
    (v: ImagingView) => {
      const stack = { state: "ended", stacked: 100, exposure_s: 100 * each, started_at: NOW - 5000, ...more };
      v.stack = stack as unknown as ImagingView["stack"];
    };

  it("offers their length where the console halved it by itself", () => {
    const f = facts([master("dark")], photographed(6.25));
    expect(lastLength(f)).toBe(6250);
    expect(say(f, "dark")).toEqual([
      "Darks from Sunday",
      "For 12.5 s photos at gain 90 and −10 °C. There are none for your last photos, of 6.25 s.",
      "For 6.25 s photos, Remove them, Take new darks",
      "grey",
    ]);
    // Those are what is missing, so they are what is on show first.
    expect(sideOf(f, null)).toBe("dark");
    // Once the camera is set to them, there is a way back.
    f.imaging!.settings!.exposure_ms = 6250;
    expect(lastLength(f)).toBeNull();
    expect(say(f, "dark", { before: { was: 12_500, is: 6250 } })[2]).toBe("Back to 12.5 s, Take darks");
    // Set to something else since then, it is where somebody wants it.
    expect(say(f, "dark", { before: { was: 12_500, is: 3000 } })[2]).toBe("Take darks");
  });

  it("says nothing of them where there are some, or no photos, or it was another night", () => {
    expect(lastLength(facts([], photographed(12.5)))).toBeNull();
    expect(lastLength(facts([master("dark", { exposure_ms: 6250 })], photographed(6.25)))).toBeNull();
    expect(lastLength(facts([], photographed(6.25, { stacked: 0, exposure_s: 0 })))).toBeNull();
    expect(lastLength(facts([], photographed(6.25, { started_at: NOW - 20 * 3600 })))).toBeNull();
    expect(lastLength(facts())).toBeNull();
  });

  it("tells whoever sets the camera what there are darks for", () => {
    const some = [
      master("dark"),
      master("dark", { exposure_ms: 3000 }),
      master("dark", { exposure_ms: 5000, gain: 1 }),
    ];
    expect(darksNote(view(some))).toBeUndefined();
    expect(darksNote(view(some, (v) => (v.settings!.exposure_ms = 15_000)))).toBe(
      "There are no darks for 15 s photos yet. You have them for 3 and 12.5 s photos.",
    );
    expect(darksNote(view(some, (v) => (v.settings!.gain = 120)))).toBe("There are no darks at gain 120 yet.");
    // Whoever takes none is not told of them.
    expect(darksNote(view([master("flat")]))).toBeUndefined();
  });
});

describe("where they stand in the night", () => {
  it("shows the one that is missing, unless one was picked or is being taken", () => {
    expect(sideOf(facts(), null)).toBe("dark");
    expect(sideOf(facts([master("dark")]), null)).toBe("flat");
    expect(sideOf(facts([master("dark"), master("flat")]), null)).toBe("dark");
    expect(sideOf(facts([master("dark")]), "dark")).toBe("dark");
    expect(sideOf(during(setOf("flat", "frames")), "dark")).toBe("flat");
    expect(sideOf(during(setOf("flat", "needs_darks")), "dark")).toBe("flat");
    // What has just been taken stays on show, but not what somebody gave up.
    expect(sideOf(during(setOf("flat", "failed")), null)).toBe("flat");
    expect(sideOf(during(setOf("flat", "stopped")), null)).toBe("dark");
  });

  it("is a stop of its own at the end of the road, only while somebody is there", () => {
    expect(road(facts(), "choose").map((s) => s.label)).toEqual(["Start", "Focus", "Choose", "Shoot"]);
    const stops = road(facts(), "darks");
    expect(stops.map((s) => s.label)).toEqual(["Start", "Focus", "Choose", "Shoot", "Darks"]);
    expect(stops.at(-1)).toMatchObject({ state: "here", to: "darks" });
    // Nothing has to be lined up for them, so there is no room taken for that.
    const unmatched = facts([], (_, f) => {
      f.setup!.steps.find((s) => s.id === "first_solve")!.state = "not_done";
      f.session!.field = { ...f.session!.field!, unsolved_s: 300 };
    });
    expect(road(unmatched, "focus").map((s) => s.label)).toContain("Align");
    expect(road(unmatched, "darks").map((s) => s.label)).not.toContain("Align");
  });

  it("follows them, and the flats until they have their darks, but not for ever", () => {
    expect(stageNow(during(setOf("dark", "frames")))).toBe("darks");
    const waiting = during(setOf("flat", "needs_darks"));
    expect(stageNow(waiting)).toBe("darks");
    expect(halfDone(waiting)).not.toBeNull();
    expect(stageNow({ ...waiting, now: waiting.now + 3600 })).toBe("choose");
    expect(uncovered({ ...waiting, now: waiting.now + 3600 })).not.toBeNull();
    expect(nightBeside(waiting)).toBe("choose");
    expect(nightBeside(facts())).toBeNull();
    expect(stageNow(during(setOf("dark", "done")))).toBe("choose");
    // An eyepiece night has no camera to take them with.
    const eyepiece = during(setOf("dark", "frames"));
    eyepiece.session!.session_kind = "visual";
    expect(stageNow(eyepiece)).not.toBe("darks");
  });

  const ended = (missing: ("dark" | "flat" | "bad_pixels")[], reason = "duration_limit") => {
    const f = structuredClone(nights.runEnded) as unknown as Facts;
    Object.assign(f, { online: true, now: f.session!.time });
    // The recorded one had gone on for half a minute.
    f.imaging!.run!.ended = { ...f.imaging!.run!.ended!, reason, at: f.now! - 20 } as never;
    f.imaging!.calibration = {
      masters: [],
      match: { frame: 9, dark: null, flat: null, bad_pixels: null, missing },
    };
    return f;
  };
  const offered = (f: Facts) => shootView(f).more.map((a) => a.label);

  it("leaves a photograph that has ended within reach meanwhile", () => {
    const f = ended([]);
    f.imaging!.calibration!.set = { ...setOf("dark", "frames"), id: `dark-${stamp(f.now! - 60)}` };
    expect(stageNow(f)).toBe("darks");
    expect(road(f, "darks").find((s) => s.id === "finish")).toMatchObject({ to: "shoot" });
    expect(road(f, "darks").find((s) => s.id === "finish")).not.toHaveProperty("idle");
  });

  it("comes before flats that were waiting when it was begun", () => {
    const f = ended([]);
    const waiting = (begun: number) => ({ ...setOf("flat", "needs_darks"), id: `flat-${stamp(f.now! + begun)}` });
    f.imaging!.calibration!.set = waiting(-10);
    expect(stageNow(f)).toBe("darks");
    f.imaging!.calibration!.set = waiting(-600);
    expect(stageNow(f)).toBe("shoot");
    expect(halfDone(f)).not.toBeNull();
  });

  it("says at the end of a photograph that its flats no longer fit", () => {
    const f = ended([], "sun_up");
    const { line } = shootView(f);
    expect(offered(f)).not.toContain("Take flats");
    f.imaging!.calibration!.match = { dark: "", flat: "", bad_pixels: 1, missing: [], flat_turned_deg: 12.3 };
    expect(line).toMatch(/^8 photos, 8 s of light\. Cap the tube before /);
    // Of more use to the next one than when the Sun comes up.
    expect(shootView(f).line).toBe("8 photos, 8 s of light. Its flats no longer fit: the camera has turned 12° since.");
    expect(offered(f)).toContain("Take flats");
  });

  it("offers them at the end of a photograph that went without", () => {
    expect(offered(ended(["dark", "flat", "bad_pixels"]))).toContain("Take darks");
    expect(offered(ended(["flat"]))).not.toContain("Take flats");
    // By day there is an even light to be had.
    expect(offered(ended(["flat"], "sun_up"))).toContain("Take flats");
    expect(offered(ended(["dark", "flat"], "sun_up"))).not.toContain("Take flats");
    expect(offered(ended([]))).toEqual(offered(ended(["bad_pixels"])));
  });
});
