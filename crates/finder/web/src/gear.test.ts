import { describe, expect, it } from "vitest";
import {
  address,
  byHand,
  byHandTonight,
  chatAt,
  chilliness,
  coolingAgain,
  doors,
  drifting,
  focusFell,
  gear,
  gone,
  inside,
  keptCold,
  leaning,
  lineOf,
  movable,
  placedAs,
  plainly,
  room,
  roughly,
  starless,
  swinging,
  toCool,
  type Part,
  unheard,
} from "./gear";
import { startView, type Facts } from "./guide";
import nights from "./test/nights.json";

// Answers recorded from the simulated console, with the console's own words where something is wrong.
type Name = keyof typeof nights;
function facts(name: Name, ...changes: ((f: Facts) => void)[]): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { ...night, online: true, now: night.session?.time ?? 0 };
  for (const change of changes) change(f);
  return f;
}

type State = "up" | "look" | "down";
/** The console says this of a part, and has for as long as anybody can remember. */
const row = (key: string, state: State, words: string) => (f: Facts) => {
  const rows = f.status!.groups.flatMap((g) => g.rows);
  const there = rows.find((r) => r.key === key);
  if (there != null) Object.assign(there, { state, words });
  else f.status!.groups[0]!.rows.push({ key, name: key, state, words });
};
/** It has never been seen: it has no row, and is only named among what is missing. */
const never = (key: string) => (f: Facts) => {
  for (const g of f.status!.groups) g.rows = g.rows.filter((r) => r.key !== key);
  missing(f, key);
};
const missing = (f: Facts, ...keys: string[]) =>
  Object.assign(
    f.setup!.steps.find((s) => s.id === "equipment")!,
    { state: "not_done", missing: keys },
  );
const step = (id: string, change: object) => (f: Facts) =>
  void Object.assign(
    f.setup!.steps.find((s) => s.id === id)!,
    change,
  );
const eyepiece = (f: Facts) => void (f.setup!.kind = f.session!.session_kind = "visual");
const said = (f: Facts, name: string) => gear(f).find((g) => g.name === name);

const MOUNT_OFF = row("mount", "down", "Not answering · check its power and its cable");
const SILENT = row("scope_node", "down", "Not connected · check that scope-node is running");
/** The camera is this warm, and the console says it does not hold −10. */
const failing =
  (temp: number, holds = false) =>
  (f: Facts) => {
    Object.assign(f.imaging!.settings!, { cooler_on: true, set_temp_c: -10 });
    Object.assign(f.imaging!.status!, { temp_c: temp, set_temp_c: -10 });
    if (!holds)
      row("imaging_camera", "look", `Ready · ${temp}.0 °C, cooler 100 % · not holding its set point of -10.0 °C`)(f);
  };
const following = (f: Facts) =>
  void Object.assign(f.session!, {
    target: { id: "NGC 1976", messier: "M42" },
    track: { state: "tracking", wanted: true, target: { id: "NGC 1976", messier: "M42" } },
  });

describe("the telescope's parts", () => {
  it("are four on a night with the camera, and three with an eyepiece", () => {
    expect(gear(facts("siteSet")).map((g) => g.name)).toEqual([
      "Telescope computer",
      "Mount",
      "Finder camera",
      "Camera",
    ]);
    expect(gear(facts("going")).map((g) => g.name)).toEqual(["Telescope computer", "Mount", "Finder camera"]);
  });

  it("say in a word or two how they are", () => {
    const words = (...changes: ((f: Facts) => void)[]) => doors(facts("focused", ...changes)).map((g) => g.words);
    expect(words()).toEqual(["Ready", "Ready", "31 stars", "20 °C, not cooled"]);
    expect(words(following, failing(-10, true))).toEqual(["Ready", "Following M42", "31 stars", "−10 °C"]);
    expect(words(failing(4, true)).at(-1)).toBe("4 °C, going to −10");
    const here = (f: Facts) => void Object.assign(f.session!.track!, { target: { id: "here" } });
    expect(words(following, here)[1]).toBe("Following the sky");
    expect(words((f) => void Object.assign(f.session!.mount!, { moving: true }))[1]).toBe("Moving");
    expect(gear(facts("going")).find((g) => g.key === "mount")!.words).toMatch(/^Moving to M\d+$/);
    expect(gear(facts("swing")).find((g) => g.key === "mount")!.words).toBe("Swinging across the sky");
  });

  it("get time to wake before one of them counts as missing, and a camera is focused without a mount", () => {
    const f = facts("siteSet", never("mount"));
    f.missed = { mount: f.now - 3 };
    expect(said(f, "Mount")).toMatchObject({ state: "waiting", words: "Waiting for it" });
    expect(startView(f, true)).toMatchObject({ title: "Starting up", main: { label: "Focus the camera" } });
    f.missed = { mount: f.now - 30 };
    expect(startView(f, true)).toMatchObject({ title: "No mount answers", main: { label: "Focus the camera" } });
    // The telescope's computer may put its clock right after it has started.
    f.missed = { mount: f.now + 1800 };
    expect(said(f, "Mount")!.state).toBe("down");
  });

  it("ask after the 12 V of a silent mount, answered before or not, until it answers", () => {
    const help = "Is its 12 V on? Then check the USB cable. It keeps trying by itself.";
    const NEVER = row("mount", "down", "No mount answers: 12 V before USB, or choose push-to only");
    for (const [silent, title] of [
      [NEVER, "No mount answers"],
      [MOUNT_OFF, "Mount not answering"],
    ] as const) {
      const f = facts("siteSet", silent);
      expect(said(f, "Mount")).toMatchObject({ title, help });
      expect(startView(f, true)).toMatchObject({ title, line: help });
      row("mount", "up", "Ready")(f);
      expect(said(f, "Mount")!.title).toBeUndefined();
      expect(said(f, "Mount")!.help).toBeUndefined();
      expect(startView(f, true).line).not.toBe(help);
    }
  });

  it("say what to do with your hands, and that differs for one that never answered", () => {
    const start = (...changes: ((f: Facts) => void)[]) => {
      const { title, line } = startView(facts("siteSet", ...changes), true);
      return [title, line];
    };
    expect(start(MOUNT_OFF)).toEqual([
      "Mount not answering",
      "Is its 12 V on? Then check the USB cable. It keeps trying by itself.",
    ]);
    expect(start(row("mount", "down", "No mount answers: 12 V before USB, or choose push-to only"))).toEqual([
      "No mount answers",
      "Is its 12 V on? Then check the USB cable. It keeps trying by itself.",
    ]);
    expect(start(row("finder_camera", "down", "No frame for 40 s · check its cable"))).toEqual([
      "No pictures from the finder",
      "Check its cable.",
    ]);
    expect(start(never("imaging_camera"))).toEqual([
      "Camera not found",
      "Give it its power first, then start the telescope's computer again.",
    ]);
    expect(
      start(row("imaging_camera", "down", "Not answering · check its cable, and turn it on before INDI starts")),
    ).toEqual([
      "Camera not answering",
      // Or it was switched on too late, and that looks the same from here.
      "Check its cable. If it stays away, start the telescope's computer again.",
    ]);
    expect(start(row("indi", "down", "Not answering · check that indiserver is running"))[0]).toBe(
      "The camera software isn't running",
    );
    expect(start(row("storage", "down", "0.0 GB free · no room for a frame"))[0]).toBe("The disk is full");
  });

  it("keep a camera from being focused only while it is missing itself", () => {
    const label = (key: string) => startView(facts("siteSet", never(key)), true).main?.label;
    expect(label("imaging_camera")).toBeUndefined();
    expect(label("mount")).toBe("Focus the camera");
  });

  it("count what else is missing", () => {
    const pictures = row("finder_camera", "down", "No frame yet · check its cable");
    const line = (...changes: ((f: Facts) => void)[]) => startView(facts("siteSet", ...changes), true).line;
    expect(line(MOUNT_OFF, pictures, never("imaging_camera"))).toMatch(/ 2 other parts are missing too\.$/);
    expect(line(MOUNT_OFF, pictures)).toMatch(/ 1 other part is missing too\.$/);
  });

  it("are nobody's fault while the telescope's computer is silent", () => {
    const f = facts(
      "siteSet",
      SILENT,
      row("mount", "down", "No scope node"),
      row("finder_camera", "down", "No scope node"),
    );
    expect(gear(f).map((g) => [g.name, g.state, g.words])).toEqual([
      ["Telescope computer", "down", "Not answering"],
      ["Mount", "ahead", ""],
      ["Finder camera", "ahead", ""],
      ["Camera", "ahead", ""],
    ]);
    expect(startView(f, true)).toMatchObject({
      title: "Can't reach the telescope's computer",
      line: "Is it switched on? It keeps trying.",
    });
    expect(lineOf(f, "mount")).toMatch(/^Nobody can tell/);
  });

  it("wait for the finder camera where the telescope's own program is on the computer that this page comes from", () => {
    const f = facts("siteSet", SILENT, (g) => void Object.assign(g.session!.node!, { connected: false }));
    for (const address of ["127.0.0.1:50051", "localhost:50051", "[::1]:50051"]) {
      f.session!.node!.address = address;
      expect(startView(f, true)).toMatchObject({
        title: "Can't find the finder camera",
        line: "Check its cable. If it stays away, start the telescope's computer again.",
      });
    }
    // Nothing can be begun without it, and nobody is told that the others are missing as well.
    expect(startView(f, true).main).toBeUndefined();
    expect(gear(f).map((g) => [g.name, g.state, g.words])).toEqual([
      ["Telescope computer", "down", "No finder camera"],
      ["Mount", "ahead", ""],
      ["Finder camera", "ahead", ""],
      ["Camera", "ahead", ""],
    ]);
    expect(lineOf(f, "computer")).toMatch(/^It is on, but can't find the finder camera\. Check its cable\./);
    expect(lineOf(f, "finder")).toBe("Not found. Check its cable.");
    expect(lineOf(f, "mount")).toBe("Nobody can tell before the finder camera is found.");
    // It gets as long to wake as the others.
    f.missed = { scope_node: f.now - 3 };
    expect(startView(f, true).title).toBe("Starting up");
    // On a computer of its own it may as well be switched off.
    f.missed = {};
    for (const address of ["192.168.1.20:50051", "127.example.org:50051", "localhost.example.org:50051"]) {
      f.session!.node!.address = address;
      expect(startView(f, true).title).toBe("Can't reach the telescope's computer");
    }
  });

  it("are why an order comes to nothing only while nothing on the telescope answers", () => {
    const f = facts("siteSet", SILENT, (g) => void Object.assign(g.session!.node!, { connected: false }));
    const at = (address: string | null) => {
      f.session!.node!.address = address;
      return unheard(f);
    };
    expect(at("192.168.1.20:50051")).toBe("Can't reach the telescope's computer. Is it switched on? It keeps trying.");
    const [here, again] = ["Can't find the finder camera. Check its cable.", "start the telescope's computer again."];
    expect(at("127.0.0.1:50051")).toBe(`${here} If it stays away, ${again}`);
    // It is no fault of anything that nobody has said yet where it is.
    expect(at(null)).toBeNull();
    expect(unheard(facts("siteSet"))).toBeNull();
    // Whatever only starts anew is back in a moment, and nobody has to look after a cable for that.
    f.missed = { scope_node: f.now - 3 };
    expect(at("127.0.0.1:50051")).toBe("The telescope doesn't answer. Try again in a few seconds.");
    f.missed = {};
    // Nor does it explain what came to nothing for a reason of its own.
    for (const said of ["the scope node is not connected", "no mount is connected", "the scope link was lost"])
      expect(unheard(f, said)).toMatch(/^Can't find the finder camera\./);
    for (const said of ["no star was found in the field", "no target is selected"]) expect(unheard(f, said)).toBeNull();
  });

  it("are looked for at an address, and that is asked for only while there is none", () => {
    const nowhere = facts("siteSet", (f) => void Object.assign(f.session!.node!, { connected: false, address: null }));
    row("scope_node", "down", "Not paired · pair it on Start")(nowhere);
    expect(startView(nowhere, true).title).toBe("Where is the telescope's computer?");
    // Silent is nearly always power, or the Wi-Fi, and whoever types something then has no telescope that night.
    nowhere.session!.node!.address = "192.168.1.20:50051";
    expect(startView(nowhere, true).title).toBe("Can't reach the telescope's computer");
  });

  it("do without the mount on a night when somebody pushes", () => {
    const f = facts("going", eyepiece, step("first_solve", { note: "Push-to only" }), MOUNT_OFF);
    expect(said(f, "Mount")).toMatchObject({ state: "ahead", words: "No motors tonight" });
    expect(gone(f, "mount")).toBe(true);
    expect(byHandTonight(f)).toEqual([]);
  });

  it("let an eyepiece night go on by hand once the mount has been silent for half a minute", () => {
    const f = facts("siteSet", eyepiece, MOUNT_OFF);
    f.missed = { mount: f.now - 20 };
    expect(startView(f, true).more).toEqual([]);
    f.missed = { mount: f.now - 40 };
    expect(startView(f, true).more).toEqual([{ deed: "mount.byhand", label: "Push it by hand tonight" }]);
    // A camera cannot do without its motors.
    f.setup!.kind = f.session!.session_kind = "imaging";
    expect(startView(f, true).more.map((a) => a.deed)).not.toContain("mount.byhand");
  });
});

describe("the stars", () => {
  const unmatched = (seconds: number) => (f: Facts) => {
    missing(f, "star_database");
    row("star_database", "look", "Not solved yet · waiting for a live solve to measure the field")(f);
    step("first_solve", { state: "not_done" })(f);
    f.session!.field = { ...f.session!.field!, unsolved_s: seconds };
  };

  it("need not be matched before a camera is focused at dusk", () => {
    const f = facts("siteSet", unmatched(5));
    expect(startView(f, true)).toMatchObject({ title: "Everything's up", main: { label: "Focus the camera" } });
    expect(said(f, "Stars")).toMatchObject({ part: "finder", state: "waiting", words: "Looking for a match" });
    expect(said(facts("siteSet", unmatched(240)), "Stars")).toMatchObject({
      state: "look",
      words: "No match for 4 min",
    });
  });

  it("are counted, and how long ago they were matched", () => {
    const line = (...changes: ((f: Facts) => void)[]) => lineOf(facts("focused", ...changes), "finder");
    expect(line()).toBe("31 stars, matched just now.");
    expect(line((f) => (f.session!.pointing!.time -= 40))).toBe("31 stars, matched 40 s ago.");
    expect(line((f) => (f.session!.pointing = null))).toBe("31 stars, not matched yet.");
    // Plenty of them for a minute, and none that it knows: that is no cloud.
    const strange = (f: Facts) => void Object.assign(f.session!.field!, { fov_deg: null, unsolved_s: 90 });
    expect(line(strange)).toBe("31 stars, and none match. Its list of stars may be for another lens.");
    expect(line(row("finder_camera", "down", "No frame for 40 s · check its cable"))).toBe(
      "No pictures. Check its cable.",
    );
  });

  it("are gone for as long as nothing but the sky was in their way", () => {
    const f = facts("focused", (x) => (x.session!.pointing!.time -= 600));
    expect(starless(f)).toBeCloseTo(600, 0);
    f.clearSince = f.now - 200;
    expect(starless(f)).toBeCloseTo(200, 0);
    expect(lineOf(f, "finder")).toBe("No stars for 3 min. A cloud, or dew on its lens?");
    // It was somewhere else, or somebody had a hand on its focuser.
    f.clearSince = f.now - 20;
    expect(lineOf(f, "finder")).toBe("31 stars, matched 10 min ago.");
  });

  it("are not to be seen by day", () => {
    const noon = Date.UTC(2026, 11, 23, 17) / 1000;
    const f = facts("focused");
    const shift = noon - f.now;
    f.now = noon;
    Object.assign(f.session!, { time: f.session!.time! + shift });
    expect(lineOf(f, "finder")).toBe("The sky is too bright for stars.");
  });
});

describe("the camera's cold", () => {
  const how = (...changes: ((f: Facts) => void)[]) => chilliness(facts("focused", ...changes))?.how;

  it("is no fault while it gets there, and none on a night too warm for it", () => {
    expect(how()).toBeUndefined();
    expect(how(failing(4, true))).toBe("going");
    expect(how(failing(-10, true))).toBe("cold");
    expect(how(failing(-6))).toBe("limit");
    expect(said(facts("focused", failing(-6)), "Camera")).toMatchObject({ state: "up", words: "−6 °C" });
    expect(lineOf(facts("focused", failing(-6)), "camera")).toBe("At full power it gets no colder than −6 °C.");
  });

  it("is one when it is far off, still getting warmer, or colder than it was asked to be", () => {
    const f = facts("focused", failing(10));
    expect(said(f, "Camera")).toMatchObject({ state: "look", words: "Not cold: 10 °C" });
    expect(lineOf(f, "camera")).toBe("10 °C, not −10. Is its 12 V plug in?");
    // Its power went a few minutes ago.
    expect(how(failing(-4), (x) => (x.drift = { then: [-9, x.now - 100], last: [-6, x.now - 40] }))).toBe("warm");
    expect(how(failing(-4), (x) => (x.drift = { then: [-4.2, x.now - 100], last: [-4, x.now - 40] }))).toBe("limit");
    const stuck = facts("focused", failing(-24));
    expect(said(stuck, "Camera")).toMatchObject({ state: "look", words: "Stuck at −24 °C" });
    expect(lineOf(stuck, "camera")).toBe("Stuck at −24 °C. Unplug both its cables, then plug them in again.");
  });

  it("hangs on the same 12 V as the mount, so both together have one cause", () => {
    const both = facts("focused", failing(10), MOUNT_OFF);
    for (const part of ["mount", "camera"] as Part[])
      expect(lineOf(both, part)).toMatch(/^The mount doesn't answer and/);
    expect(lineOf(facts("focused", MOUNT_OFF), "mount")).toBe(
      "It doesn't answer. Is its 12 V on? Then check the USB cable. It keeps trying by itself.",
    );
  });

  it("is looked at once a minute, to tell which way it goes", () => {
    const at = (temp: number, now: number, before: ReturnType<typeof drifting> = null) =>
      drifting(before, { status: { temp_c: temp } } as never, now);
    const first = at(-10, 1000);
    expect(at(-9.5, 1030, first)).toBe(first);
    const second = at(-9, 1060, first);
    expect(second).toEqual({ then: [-10, 1000], last: [-9, 1060] });
    // A clock that was put back begins anew, and a camera that says nothing has no temperature.
    expect(at(-9, 900, second)).toEqual({ then: [-9, 900], last: [-9, 900] });
    expect(drifting(second, { state: "no_link" } as never, 1100)).toBeNull();
  });

  it("is told with the focus on the camera's page", () => {
    const f = facts("focused", failing(-10, true));
    expect(lineOf(f, "camera")).toMatch(/^−10 °C\. In focus since \d+:\d\d(\s[AP]M)?, 3\.1 px\.$/);
    expect(lineOf(facts("siteSet"), "camera")).toBe("20 °C, not cooled. Not focused tonight.");
    // The sharpest it was tonight says nothing of now: here somebody has begun to focus and given up.
    const early = structuredClone(f);
    early.imaging!.focus!.record = null as never;
    step("imaging_focus", { state: "not_done" })(early);
    early.imaging!.focus!.record = f.imaging!.focus!.record;
    early.imaging!.focus!.aid = { ...early.imaging!.focus!.aid, state: "failed", since: f.now - 5 } as never;
    expect(lineOf(early, "camera")).toBe("−10 °C. Not in focus.");
  });
});

describe("a cooler that went off without a word", () => {
  const settings = (on: boolean, to: number | null) => ({ settings: { cooler_on: on, set_temp_c: to } }) as never;
  /** One more answer at `now`, after what is known by then. */
  const kept = (cooled: Facts["cooled"], view: never, now: number, more: Partial<Facts> = {}) =>
    keptCold({ ...facts("focused"), plan: null, ...more, cooled, now }, view);

  it("is remembered with what it was set to, once every ten minutes", () => {
    const first = kept(null, settings(true, -10), 1000);
    expect(first).toEqual({ at: 1000, to: -10 });
    expect(kept(first, settings(true, -10), 1500)).toBe(first);
    expect(kept(first, settings(true, -10), 1700)).toEqual({ at: 1700, to: -10 });
    expect(kept(first, settings(true, -15), 1010)).toEqual({ at: 1010, to: -15 });
    // Off, or not heard of: what was known stays.
    expect(kept(first, settings(false, null), 1800)).toBe(first);
    expect(kept(first, { state: "no_link" } as never, 1800)).toBe(first);
    expect(kept(undefined, settings(false, null), 1800)).toBeNull();
  });

  it("is let be where somebody has switched it off on another device, and not a list at its end", () => {
    const first = { at: 1000, to: -10 };
    const list = (state: string, at?: number, more: object = {}, alerts: object[] = []) =>
      ({ state, items: [], alerts, ...(at != null && { ended: { at, ...more } }) }) as unknown as Facts["plan"];
    const goes = (more: Partial<Facts>) =>
      kept(first, settings(false, -10), 1800, { imaging: settings(true, -10), ...more });
    expect(goes({})).toBeNull();
    expect(goes({ plan: list("ended", 900) })).toBeNull();
    // A list that ends switches it off without a word, also a list of one.
    expect(goes({ plan: list("ended", 1790) })).toBe(first);
    expect(goes({ plan: list("resting") })).toBe(first);
    expect(goes({ alone: list("running") })).toBe(first);
    // With the camera away at its end it does so once the camera is back.
    expect(goes({ plan: list("ended", 900, { cooler_due: true }) })).toBe(first);
    const late = (at: number) => list("ended", 900, {}, [{ kind: "cooler_off", at, message: "" }]);
    expect(goes({ plan: late(1790) })).toBe(first);
    expect(goes({ plan: late(1200) })).toBeNull();
  });

  const off = (f: Facts) => void Object.assign(f.imaging!.settings!, { cooler_on: false, set_temp_c: -10 });
  const was = (hours: number) => (f: Facts) => void (f.cooled = { at: f.now - hours * 3600, to: -10 });

  it("goes on again for what comes next, where it was on tonight", () => {
    expect(toCool(facts("focused", off, was(1)))).toBe(-10);
    // Last night's cold is nothing somebody asked for tonight, and neither is one that never was.
    expect(toCool(facts("focused", off, was(20)))).toBeNull();
    expect(toCool(facts("focused", off))).toBeNull();
    // It is on, or there is no camera in it.
    expect(toCool(facts("focused", failing(-10, true), was(1)))).toBeNull();
    expect(toCool(facts("focused", off, was(1), eyepiece))).toBeNull();
  });

  it("is said for as long as it takes to get there", () => {
    const again = (f: Facts) => void (f.again = f.now - 60);
    expect(coolingAgain(facts("focused", failing(3, true), again))).toBe("Cooling again: 3 °C, going to −10 °C.");
    expect(coolingAgain(facts("focused", failing(-10, true), again))).toBeUndefined();
    // Switched on by somebody it is their doing, and the camera's page says how far it is.
    expect(coolingAgain(facts("focused", failing(3, true)))).toBeUndefined();
  });
});

describe("the telescope's computer", () => {
  it("is only spoken of when something is the matter with it", () => {
    const well = facts(
      "focused",
      row("clock", "up", "Synced"),
      row("storage", "up", "412.6 GB free · 7900 frames"),
      row("power", "up", "OK"),
      row("indi", "look", "Up · 1 of 2 devices · check the cameras' cables"),
      row("power_source", "up", "On mains · 100 %"),
    );
    expect(inside(well)).toEqual([]);
    expect(lineOf(well, "computer")).toBe("On mains power. Room for 6 h of photos.");
    expect(lineOf(facts("focused"), "computer")).toBe("It is up and running.");
  });

  it("speaks for what is inside it, the worst of it first", () => {
    const computer = (...changes: ((f: Facts) => void)[]) => doors(facts("focused", ...changes))[0]!;
    expect(computer(row("clock", "look", "Not synced · 30 min behind this device"))).toMatchObject({
      state: "look",
      words: "Its clock is wrong",
    });
    const full = row("storage", "down", "0.0 GB free · no room for a frame");
    expect(computer(row("power", "look", "Low voltage now"), full)).toMatchObject({
      state: "down",
      words: "Its disk is full",
    });
    expect(computer(row("power_source", "look", "On battery · 62 %"))).toMatchObject({
      state: "up",
      words: "On battery, 62%",
    });
    expect(computer(row("power_source", "look", "On battery · 18 %"))).toMatchObject({
      state: "look",
      words: "On battery, 18%",
    });
  });

  it("is short of power however the console puts it, as long as that is so now", () => {
    const power = (words: string) => {
      const f = facts("focused", row("power", "look", words));
      return inside(f).map((g) => g.words);
    };
    // A computer that gets too little is slowed down at the same time, so that is how it mostly comes.
    expect(power("Low voltage and throttled now")).toEqual(["Too little"]);
    expect(power("Low voltage, speed capped and throttled now")).toEqual(["Too little"]);
    expect(power("Throttled now")).toEqual([]);
    expect(power("Low voltage and throttled since the computer started")).toEqual([]);
  });

  it("has words of its own for each of them", () => {
    const f = facts(
      "focused",
      row("clock", "look", "Not synced · 30 min behind this device"),
      row("storage", "look", "1.4 GB free · 27 frames, under an hour at 1 s"),
      row("power", "look", "Low voltage now"),
      row("imaging_solver", "look", "Not set up · start the console with --astap"),
    );
    expect(inside(f).map((g) => [g.name, g.words])).toEqual([
      ["Picture solver", "Missing"],
      ["Disk", "Room for 1 min"],
      ["Clock", "30 min behind this phone"],
      ["Power", "Too little"],
    ]);
    expect(lineOf(f, "computer")).toBe("It gets too little power. Try another plug or cable.");
  });

  it("minds the clock only when it is minutes out", () => {
    for (const words of [
      "Not synced",
      "Not synced · within 1 s of this device",
      "Not synced · 40 s ahead of this device",
    ])
      expect(said(facts("focused", row("clock", "look", words)), "Clock")).toBeUndefined();
    const hours = facts("focused", row("clock", "look", "Not synced · 6 h 0 min ahead of this device"));
    expect(said(hours, "Clock")!.words).toBe("6 h 0 min ahead of this phone");
  });

  it("does not mind a moment of low power that is long over", () => {
    const f = facts("focused", row("power", "look", "Low voltage since the scope node's computer started"));
    expect(inside(f)).toEqual([]);
  });

  it("counts its room by the length that is set, and only for a camera", () => {
    const with60GB = row("storage", "up", "60.0 GB free · 1150 frames");
    const at = (ms: number) => facts("focused", with60GB, (f) => (f.imaging!.settings!.exposure_ms = ms));
    expect(room(at(1000))).toBe(3450);
    expect(room(at(25_000))).toBe(31_050);
    expect(room(facts("focused", row("storage", "down", "0.0 GB free · no room for a frame")))).toBe(0);
    expect(room(facts("going", with60GB))).toBeNull();
    expect([roughly(1500), roughly(8000), roughly(111_000)]).toEqual(["25 min", "2 h 13 min", "30 h"]);
  });
});

describe("what somebody has set by hand", () => {
  it("shows itself on the finder camera, whatever it was", () => {
    const by = (settings: object) => facts("focused", (f) => (f.session!.camera_settings = settings as never));
    expect(byHand(by({ exposure_ms: "auto", gain: "auto", sigma: 8 }))).toEqual([]);
    const f = by({ exposure_ms: 200, gain: 180, sigma: 8 });
    expect(byHand(f).map((s) => s.words)).toEqual(["exposure 200 ms", "gain 180"]);
    expect(byHand(f).map((s) => s.setting)).toEqual(["finder_camera.exposure_ms", "finder_camera.gain"]);
    expect(said(f, "Finder camera")).toMatchObject({ state: "look", words: "Set by hand" });
    expect(byHand(by({ sigma: 5 }))).toEqual([{ setting: "finder_camera.sigma", words: "threshold 5" }]);
  });
});

describe("the base", () => {
  it("may be taken for moved only while everything rests and the stars are in view", () => {
    const can = (...changes: ((f: Facts) => void)[]) =>
      movable(facts("focused", (f) => (f.session!.pointing!.time = f.session!.time! - 1), ...changes));
    expect(can()).toBe(true);
    expect(can(following)).toBe(false);
    expect(can((f) => (f.session!.mount!.moving = true))).toBe(false);
    expect(can((f) => (f.session!.axis_move = { state: "moving" } as never))).toBe(false);
    expect(can((f) => (f.session!.pointing!.time -= 30))).toBe(false);
    expect(can((f) => (f.session!.mount!.connected = false))).toBe(false);
  });

  it("is measured by a swing across the sky, once there is a mount to swing and it knows where it points", () => {
    expect(swinging(facts("found"))).toBe(true);
    expect(swinging(facts("found", (f) => (f.session!.mount!.connected = false)))).toBe(false);
    expect(swinging(facts("siteSet"))).toBe(false);
    expect(leaning(facts("found"))).toBe("Swings across the sky, about a minute");
    const done = facts("found", step("improve_goto", { state: "done" }), (f) => {
      f.session!.model = { ...f.session!.model!, base_tilt: { deg: 2.96 } as never };
    });
    expect(leaning(done)).toBe("Done tonight. The base leans 3.0°.");
  });
});

describe("the place", () => {
  /** By the clock of whatever this runs on, as on the page. The 24th is a Thursday. */
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).getTime() / 1000;
  const placed = (now: number, change: (f: Facts) => void) =>
    placedAs(facts("nextNight", (f) => void (f.now = now), change));
  /** Saved then, or nobody knows when. */
  const from = (then: number | null) => step("equipment", { kept: { what: "site", from: then } });

  it("is said to be as on the night it was saved", () => {
    expect(placed(at(24, 19), from(at(23, 20)))).toBe("As last night");
    expect(placed(at(24, 19), from(at(24, 2)))).toBe("As last night");
    expect(placed(at(24, 19), from(at(19, 20)))).toBe("As on Saturday");
    expect(placed(at(24, 19), from(null))).toBe("As on an earlier night");
  });

  it("belongs to the night to come when it was saved in the morning", () => {
    // For the rest of the morning somebody has only just saved it.
    expect(placed(at(24, 10), from(at(24, 9)))).toBeNull();
    expect(placed(at(24, 12), from(at(24, 9)))).toBe("As this morning");
    expect(placed(at(24, 19), from(at(24, 9)))).toBe("As this morning");
    expect(placed(at(25, 2), from(at(24, 9)))).toBe("As yesterday morning");
    expect(placed(at(24, 19), from(at(23, 9)))).toBe("As last night");
    expect(placed(at(24, 19), from(at(19, 9)))).toBe("As on Saturday");
  });

  it("is not spoken of once somebody has saved it tonight, or where the console says nothing of it", () => {
    expect(placed(at(24, 19), from(at(24, 18)))).toBeNull();
    expect(placed(at(24, 19), step("equipment", { kept: null }))).toBeNull();
    expect(placed(at(24, 19), step("equipment", { kept: { what: "something else", from: null } }))).toBeNull();
    expect(placed(at(24, 19), (f) => void (f.setup = null))).toBeNull();
  });
});

describe("the ways in", () => {
  it("shows an address without the number that is always the same", () => {
    expect(plainly("192.168.1.20:50051")).toBe("192.168.1.20");
    expect(plainly("telescope.local:6000")).toBe("telescope.local:6000");
    expect(plainly(null)).toBe("");
    // As it is shown it can be given back.
    expect(address(plainly("192.168.1.20:50051"))).toBe("192.168.1.20:50051");
  });

  it("takes an address as people write them", () => {
    expect(address(" 192.168.1.20 ")).toBe("192.168.1.20:50051");
    expect(address("http://scope.local/")).toBe("scope.local:50051");
    expect(address("scope.local:6000")).toBe("scope.local:6000");
    expect(address("[fe80::1]")).toBe("[fe80::1]:50051");
    for (const wrong of ["", "a b", "scope:99999", "x:y:z"]) expect(address(wrong)).toBeNull();
  });

  it("gives a chat the address that other computers can use", () => {
    const urls = ["http://localhost:8080/mcp", "http://192.168.1.20:8080/mcp"];
    expect(chatAt({ enabled: true, urls })).toBe(urls[1]);
    expect(chatAt({ enabled: true, local_only: true, urls: urls.slice(0, 1) })).toBeNull();
    expect(chatAt({ enabled: false, urls })).toBeUndefined();
    expect(chatAt(null)).toBeUndefined();
  });

  it("says why the finder's focusing ended when nobody ended it", () => {
    expect(focusFell(null)).toBeUndefined();
    expect(focusFell({ ended: "stopped" })).toBeUndefined();
    expect(focusFell({ ended: "failed", error: "no raw frame arrived within 15 s" })).toBe(
      "It ended by itself: it got no pictures",
    );
    expect(focusFell({ ended: "failed", error: "the finder camera's exposure or gain changed during the run" })).toBe(
      "It ended by itself: its exposure was changed",
    );
  });
});
