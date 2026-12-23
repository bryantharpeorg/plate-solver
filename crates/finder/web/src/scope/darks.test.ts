import { describe, expect, it } from "vitest";
import type { CalibrationMaster, CalibrationSet, ImagingView } from "../api";
import {
  course,
  darkFor,
  darksNote,
  darksView,
  flatFor,
  lastLength,
  paced,
  pictured,
  setNews,
  sideOf,
  standing,
  takingWords,
  type Side,
} from "./darks";
import { halfDone, road, shootView, stageNow, type Facts, type Pace } from "./guide";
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
const say = (f: Facts, side: Side, before?: number) => {
  const { title, line, main, more, mild } = darksView(f, side, before);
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
    expect(say(warm, "dark")[0]).toBe("No darks without cooling");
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

  it("says how to take flats", () => {
    const [title, line, buttons] = say(facts(), "flat");
    expect([title, buttons]).toEqual(["No flats yet", "Take flats"]);
    expect(line).toMatch(
      /^Stretch a white cloth over the open tube and point it at an even light: .* away from the Sun/,
    );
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
      "Cancel",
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
      "Choose a target",
    ]);
    expect(say(during(setOf("flat", "done"), [dark, flat]), "flat")).toEqual([
      "Flats are done",
      "Every photo uses them from now on. The cover can come off.",
      "Choose a target",
    ]);
  });

  it("takes the darks as well while it is covered", () => {
    expect(say(during(setOf("flat", "done"), [flat]), "flat")).toEqual([
      "Flats are done",
      "Every photo uses them from now on. Leave it covered: there are no darks for 12.5 s photos yet.",
      "Take darks too",
    ]);
  });

  it("is news for an hour, and then they are simply there", () => {
    const f = during(setOf("dark", "done"), [dark]);
    expect(setNews(f)).toEqual({ id: `${dark.id} done`, words: "Darks are done" });
    // Those of long photos may take more than an hour themselves.
    const long = during(setOf("dark", "done", { exposure_ms: 300_000 }), [dark]);
    expect(setNews({ ...long, now: NOW + 5400 })).not.toBeNull();
    f.now += 4000;
    expect(setNews(f)).toBeNull();
    expect(say(f, "dark")).toEqual([
      "Darks from earlier tonight",
      "For 12.5 s photos at gain 90 and −10 °C.",
      "Remove them, Take new darks",
      "grey",
    ]);
  });

  it("says when they were taken, by day as well", () => {
    expect(standing(null, NOW)).toBe("None yet");
    expect(standing(master("dark"), NOW)).toBe("Sunday");
    expect(standing(master("dark", { made_at: at(22, 15) }), NOW)).toBe("Today");
    expect(standing(master("dark", { made_at: at(21, 15) }), NOW)).toBe("Last night");
    expect(standing(master("flat", { made_at: at(22, 6, 40) }), at(22, 8))).toBe("Today");
    expect(standing(master("dark", { made_at: at(22, 1) }), at(22, 2))).toBe("Earlier tonight");
    expect(standing(master("dark", { made_at: at(2, 21) }), NOW)).toMatch(/2/);
  });

  it("says so when light got in while they were taken", () => {
    expect(say(facts([master("dark", { checked: false })]), "dark")[1]).toBe(
      "For 12.5 s photos at gain 90 and −10 °C. Light was getting in while they were taken, or so it seemed.",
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
    expect(say(turned, "flat")).toEqual([
      "The camera has turned 12°",
      "Its flats were taken before that, and no longer fit.",
      "Remove them, Take new flats",
    ]);
    // The new ones are not the ones that the last photo was too far turned for.
    turned.imaging!.calibration!.masters.push(master("flat", { made_at: at(22, 17, 30) }));
    expect(say(turned, "flat")[0]).toBe("Flats from earlier tonight");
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
    expect(setNews(f)!.words).toBe(
      title.includes("nothing")
        ? title
        : `${side === "dark" ? "Darks" : "Flats"}: ${title[0]!.toLowerCase()}${title.slice(1)}`,
    );
    // Tomorrow nobody asks what went wrong.
    expect(say({ ...f, now: f.now + 86_400 }, side)[0]).toMatch(/^No /);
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
    expect(say(f, "dark", 12_500)[2]).toBe("Back to 12.5 s, Take darks");
    expect(say(f, "dark", 6250)[2]).toBe("Take darks");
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
    expect(stageNow(during(setOf("dark", "done")))).toBe("choose");
    // An eyepiece night has no camera to take them with.
    const eyepiece = during(setOf("dark", "frames"));
    eyepiece.session!.session_kind = "visual";
    expect(stageNow(eyepiece)).not.toBe("darks");
  });

  const ended = (missing: ("dark" | "flat" | "bad_pixels")[], reason = "duration_limit") => {
    const f = structuredClone(nights.runEnded) as unknown as Facts;
    Object.assign(f, { online: true, now: f.session!.time });
    f.imaging!.run!.ended = { ...f.imaging!.run!.ended!, reason, at: f.now! - 30 } as never;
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

  it("offers them at the end of a photograph that went without", () => {
    expect(offered(ended(["dark", "flat", "bad_pixels"]))).toContain("Take darks");
    expect(offered(ended(["flat"]))).not.toContain("Take flats");
    // By day there is an even light to be had.
    expect(offered(ended(["flat"], "sun_up"))).toContain("Take flats");
    expect(offered(ended(["dark", "flat"], "sun_up"))).not.toContain("Take flats");
    expect(offered(ended([]))).toEqual(offered(ended(["bad_pixels"])));
  });
});
