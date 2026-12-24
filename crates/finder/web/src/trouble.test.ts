import { describe, expect, it } from "vitest";
import type { Facts } from "./guide";
import nights from "./test/nights.json";
import { hear, leftOn, listened, speaks, stillSo, troubles, UNHEARD, type Heard } from "./trouble";

type Name = keyof typeof nights;
type Change = (f: Facts) => void;
/** A night in full darkness, everything well and the stars just matched. */
function facts(name: Name, ...changes: Change[]): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { plan: null, ...night, online: true, now: night.session?.time ?? 0 };
  for (const change of changes) change(f);
  return f;
}
const row =
  (key: string, state: "up" | "look" | "down", words: string): Change =>
  (f) => {
    const there = f.status!.groups.flatMap((g) => g.rows).find((r) => r.key === key);
    if (there != null) Object.assign(there, { state, words });
    else f.status!.groups[0]!.rows.push({ key, name: key, state, words });
  };
const GONE = {
  computer: row("scope_node", "down", "Not connected · check that scope-node is running"),
  mount: row("mount", "down", "Not answering · check its power and its cable"),
  finder: row("finder_camera", "down", "No frame for 40 s · check its cable"),
  camera: row("imaging_camera", "down", "Not answering · check its cable, and turn it on before INDI starts"),
};
/** For so many seconds, as far as this phone has seen. */
const since =
  (seconds: number, ...keys: string[]): Change =>
  (f) =>
    void (f.missed = Object.fromEntries(keys.map((key) => [key, f.now - seconds])));
const failing =
  (temp: number): Change =>
  (f) => {
    Object.assign(f.imaging!.settings!, { cooler_on: true, set_temp_c: -10 });
    Object.assign(f.imaging!.status!, { temp_c: temp, set_temp_c: -10 });
    row("imaging_camera", "look", `Ready · ${temp}.0 °C, cooler 100 % · not holding its set point of -10.0 °C`)(f);
  };
const space =
  (frames: number, each: number): Change =>
  (f) => {
    f.imaging!.settings!.exposure_ms = each * 1000;
    row("storage", "look", `1.4 GB free · ${frames} frames, under an hour at ${each} s`)(f);
  };
const battery = (percent: number) => row("power_source", "look", `On battery · ${percent} %`);
const clouds =
  (seconds: number): Change =>
  (f) => {
    f.session!.pointing!.time -= seconds;
    f.clearSince = f.now - 7200;
  };
const all = (heard: Heard, ...changes: Change[]) => troubles(facts("focused", ...changes), heard).map((t) => t.words);
const words = (...changes: Change[]) => all(UNHEARD, ...changes);

describe("what goes wrong", () => {
  it("is nothing on a good night", () => {
    for (const name of ["focused", "found", "swung", "there", "runStacking", "runEnded"] as const)
      expect(troubles(facts(name), UNHEARD)).toEqual([]);
  });

  it("is a part that had answered and has not for 20 s", () => {
    expect(words(GONE.mount, since(10, "mount"))).toEqual([]);
    expect(words(GONE.mount, since(25, "mount"))).toEqual(["The mount doesn't answer"]);
    expect(words(GONE.camera, since(25, "imaging_camera"))).toEqual(["The camera doesn't answer"]);
    expect(words(GONE.finder, since(25, "finder_camera"))).toEqual(["No pictures from the finder"]);
    // Whoever has just opened the page is told at once, and one that never answered is the first screen's business.
    expect(words(GONE.mount)).toEqual(["The mount doesn't answer"]);
    expect(words(row("mount", "down", "No mount answers: 12 V before USB, or choose push-to only"))).toEqual([]);
    expect(words(row("finder_camera", "down", "No frame yet · check its cable"))).toEqual([]);
  });

  it("is not a mount on a night that somebody pushes the telescope by hand", () => {
    const byHand: Change = (f) =>
      void Object.assign(
        f.setup!.steps.find((s) => s.id === "first_solve")!,
        { note: "Push-to only" },
      );
    expect(words(GONE.mount, byHand)).toEqual([]);
    expect(words(GONE.finder, byHand)).toEqual(["No pictures from the finder"]);
  });

  it("is said once where it has one cause", () => {
    const gone = ["mount", "finder", "camera"] as const;
    const everything = [
      GONE.computer,
      ...gone.map((part) => row(part === "mount" ? part : `${part}_camera`, "down", "No scope node")),
    ];
    expect(words(...everything)).toEqual(["The computer is silent"]);
    // Where this page comes from the same computer, that one is well, and what is missing is the finder camera.
    const here: Change = (f) => void Object.assign(f.session!.node!, { connected: false, address: "127.0.0.1:50051" });
    expect(words(...everything, here)).toEqual(["The finder camera is gone"]);
    // Where that camera is to be focused nobody has been told yet. A screen that says it is missing says it already.
    const screen = (title: string) => speaks(facts("focused", ...everything, here), UNHEARD, title)?.words;
    expect(screen("Focus the finder camera")).toBe("The finder camera is gone");
    expect(screen("Can't find the finder camera")).toBeUndefined();
    // The mount and the camera's cooler hang on the same 12 V.
    expect(words(GONE.mount, failing(10))).toEqual(["Is the 12 V off?"]);
    expect(words(failing(10))).toEqual(["The camera isn't cold: 10 °C"]);
    expect(words(failing(-24))).toEqual(["The camera is stuck: −24 °C"]);
    expect(words(failing(-6))).toEqual([]);
  });

  it("is a disk with room for less than half an hour of photos", () => {
    expect(words(space(200, 8))).toEqual([]);
    expect(words(space(100, 13))).toEqual(["Room for 25 min of photos"]);
    expect(words(row("storage", "down", "0.0 GB free · no room for a frame"))).toEqual(["The disk is full"]);
  });

  it("is a battery after a night on mains, or one that is almost empty", () => {
    expect(words(battery(98))).toEqual([]);
    const mains = { ...UNHEARD, mains: facts("focused").now - 3600 };
    expect(all(mains, battery(98))).toEqual(["Computer on battery, 98%"]);
    expect(all(mains, battery(18))).toEqual(["The computer's battery: 18%"]);
    expect(words(battery(18))).toEqual(["The computer's battery: 18%"]);
    expect(all({ ...UNHEARD, mains: 1 }, battery(98))).toEqual([]);
  });

  it("is a sky without stars, where nothing else was in their way", () => {
    expect(words(clouds(100))).toEqual([]);
    expect(words(clouds(200))).toEqual(["No stars for 3 min"]);
    // It has only just stopped moving, or a hand has only just left its focuser.
    expect(words(clouds(200), (f) => (f.clearSince = f.now - 30))).toEqual([]);
    // A photograph has words of its own for that.
    expect(troubles(facts("runStacking", clouds(200)), UNHEARD)).toEqual([]);
    // And without a place nobody can tell the day from the night.
    expect(words(clouds(200), (f) => (f.session!.site = null))).toEqual([]);
  });

  it("is not that somebody has put the telescope away in the morning", () => {
    const dawn: Change = (f) => {
      const by = Date.UTC(2026, 11, 23, 11, 45) / 1000 - f.now;
      f.now += by;
      Object.assign(f.session!, { time: f.session!.time! + by });
    };
    expect(words(GONE.mount, clouds(200), dawn)).toEqual([]);
    expect(words(GONE.computer, dawn)).toEqual([]);
    expect(words(space(100, 13), battery(12), failing(10), dawn)).toEqual([
      "The camera isn't cold: 10 °C",
      "Room for 25 min of photos",
      "The computer's battery: 12%",
    ]);
  });

  it("comes with the worst first", () => {
    expect(words(GONE.finder, GONE.mount, space(100, 13), battery(12), failing(-24))).toEqual([
      "The mount doesn't answer",
      "No pictures from the finder",
      "The camera is stuck: −24 °C",
      "Room for 25 min of photos",
      "The computer's battery: 12%",
    ]);
  });
});

describe("what was heard", () => {
  const ill = (...more: Change[]) => facts("focused", GONE.mount, ...more);
  const later = (f: Facts, by: number) => ({ ...f, now: f.now + by });

  it("is not said again, and leaves a mark beside the dots", () => {
    const f = ill(space(100, 13));
    const first = speaks(f, UNHEARD, "Choose")!;
    expect(first).toMatchObject({ words: "The mount doesn't answer", part: "mount" });
    expect(stillSo(f, UNHEARD)).toBeNull();
    const heard = hear(UNHEARD, first, f.now);
    expect(speaks(f, heard, "Choose")!.words).toBe("Room for 25 min of photos");
    expect(stillSo(f, heard)).toEqual({ state: "down", words: "Mount: not answering" });
  });

  it("is news again only after it was over for a minute", () => {
    const f = ill();
    let heard = hear(UNHEARD, speaks(f, UNHEARD, "")!, f.now);
    // An hour of it, looked at every quarter of a minute.
    for (let s = 0; s <= 3600; s += 15) heard = listened(heard, later(f, s));
    expect(speaks(later(f, 3600), heard, "")).toBeNull();
    const well = facts("focused");
    heard = listened(heard, later(well, 3630));
    expect(speaks(later(f, 3640), heard, "")).toBeNull();
    heard = listened(heard, later(well, 3700));
    expect(speaks(later(f, 3710), heard, "")!.words).toBe("The mount doesn't answer");
  });

  it("stays heard on a page that was closed for a while, and needs a moment to see that it is still so", () => {
    const f = ill();
    const heard = hear(UNHEARD, speaks(f, UNHEARD, "")!, f.now);
    // Opened again after ten minutes, it has seen the mount silent for no time at all.
    const again = later({ ...f, missed: { mount: f.now + 600 } }, 600);
    expect(speaks(again, listened(heard, again), "")).toBeNull();
    const [soon, sure] = [later(again, 15), later(again, 25)];
    const kept = listened(listened(heard, again), soon);
    expect(speaks(sure, kept, "")).toBeNull();
    expect(stillSo(sure, kept)).toEqual({ state: "down", words: "Mount: not answering" });
    // The next night it is news.
    const next = later({ ...f, missed: { mount: f.now + 80_000 } }, 80_000);
    expect(speaks(later(next, 25), listened(heard, next), "")!.words).toBe("The mount doesn't answer");
  });

  it("is kept as it is while nobody knows how things are", () => {
    const heard = hear(UNHEARD, { id: "mount" } as never, 1000);
    expect(listened(heard, { ...facts("focused"), status: null })).toBe(heard);
    expect(listened(heard, { ...facts("focused"), imaging: null })).toBe(heard);
    // And nothing is written down anew while nothing has changed.
    const f = facts("focused");
    expect(listened(UNHEARD, f)).toBe(UNHEARD);
  });

  it("remembers when the computer was last on mains", () => {
    const f = facts("focused", row("power_source", "up", "On mains · 100 %"));
    const heard = listened(UNHEARD, f);
    expect(heard.mains).toBe(f.now);
    expect(listened(heard, later(f, 5))).toBe(heard);
    const unplugged = later(facts("focused", battery(97)), 20);
    expect(speaks(unplugged, heard, "")!.words).toBe("Computer on battery, 97%");
    // Good to know, and no reason for a mark all night.
    expect(stillSo(unplugged, hear(heard, speaks(unplugged, heard, "")!, unplugged.now))).toBeNull();
  });

  it("is not said on a screen whose title says it already", () => {
    expect(speaks(ill(), UNHEARD, "Mount not answering")).toBeNull();
    expect(speaks(facts("focused", GONE.camera), UNHEARD, "Camera not answering")).toBeNull();
    expect(speaks(facts("focused", clouds(200)), UNHEARD, "No match with the stars yet")).toBeNull();
  });
});

describe("a list that was left on", () => {
  const list =
    (state: string, at?: number): Change =>
    (f) =>
      void (f.plan = { state, targets: [], ...(at != null && { next: { id: "M42", at } }) } as never);

  it("is told of on a night with an eyepiece, before it moves by itself", () => {
    const f = facts("swung", list("waiting", 1798000000));
    expect(leftOn(f)).toMatchObject({ at: 1798000000 });
    expect(leftOn(f)!.words).toMatch(/^The list starts at \d+:\d\d/);
    expect(leftOn(facts("swung", list("running")))!.words).toBe("Tonight's list is still on");
    expect(leftOn(facts("swung", list("resting")))).toBeNull();
    expect(leftOn(facts("swung"))).toBeNull();
    // One target by itself goes by its name, however it is framed.
    const one = (state: string, at?: number) =>
      leftOn(
        facts("swung", (g) => {
          list(state, at)(g);
          g.alone = { ...g.plan!, items: [{ name: "M42 6.2' W" }] } as never;
          g.plan = null;
        }),
      );
    expect(one("waiting", 1798000000)!.words).toMatch(/^M42 starts at \d+:\d\d/);
    expect(one("running")!.words).toBe("M42 is still on");
    // With the camera in, that is the night itself.
    expect(leftOn(facts("focused", list("waiting", 1798000000)))).toBeNull();
  });
});
