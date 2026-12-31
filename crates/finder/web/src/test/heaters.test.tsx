// The dew heaters (099 US9): their row behind the dots and on Start, the line that speaks up, and their panel. The words
// expected here are the ones spec.md lists.
import { readFileSync } from "node:fs";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Accessory, DewView, Problem } from "../api";
import { button, fresh, headline, later, more, night, open, part, passes, press, tap, type Recorded } from "./page";

fresh();

const [DOT, RING, TRIANGLE] = ["up", "ahead", "look"];
const [SECONDARY, FINDER] = ["Secondary mirror", "Finder camera"];
type Names = [a?: string | undefined, b?: string | undefined];
type Change = Omit<Partial<Accessory>, "dew"> & {
  names?: Names;
  levels?: [a: number, b: number];
  air?: boolean;
} & Partial<Pick<DewView, "auto" | "likely">>;

/** A box that has been seen, with both its heaters named and nothing to do in dry air, but for what is said. */
function box(change: Change = {}): Accessory {
  const { names = [SECONDARY, FINDER], levels = [0, 0], auto = true, likely = false, air = true, ...own } = change;
  const heaters = ["A", "B"].map((socket, i) => ({
    socket,
    percent: levels[i]!,
    amps: 0,
    ...(names[i] != null && { name: names[i] }),
  }));
  const read = { auto, likely, heaters, ...(air && { air_c: 4, humidity: 88, dew_point_c: 2.2 }) };
  const it = { id: "one", kind: "dew_heaters", model: "A box", state: "ready", seen: true, ...own } as Accessory;
  return it.state === "ready" ? { ...it, dew: read } : it;
}
const state = (state: Accessory["state"], change: Change = {}) => box({ state, ...change });
/** It has this problem, in the state in which the console finds it. */
const bad = (kind: Problem["kind"], sockets?: string, change: Change = {}) => {
  const ready = ["no_air", "no_current", "off"].includes(kind);
  const where = ready ? "ready" : kind === "gone" || kind === "vanished" ? "not_plugged_in" : "not_answering";
  return box({
    state: where,
    problem: { kind, ...(sockets != null && { sockets: [...sockets] }) },
    ...(kind === "no_air" && { air: false }),
    ...(kind === "off" && { auto: false, likely: true }),
    ...(kind === "no_current" && { levels: [100, 100] }),
    ...change,
  });
};

/** The page on a night, and what is plugged in there from one moment to the next. */
async function rig(first: Accessory, hash = "", when = night("focused")) {
  history.replaceState(null, "", `/${hash}`);
  let accessories = [first];
  const at = await open(when, {
    answer: {
      "/api/accessories": () => ({ accessories }),
      "PUT /api/accessories/one": () => ({
        accessories: (accessories = accessories.map((a) => ({ ...a, seen: true }))),
      }),
    },
  });
  /** From now on these are plugged in, and the page has asked. */
  const plug = async (...boxes: Accessory[]) => {
    accessories = boxes;
    const { refresh } = await import("../console");
    await act(async () => refresh());
    await later(10);
  };
  /** The same, and it knows. */
  const is = async (...boxes: Accessory[]) => {
    await plug(...boxes);
    const { getNight } = await import("../console");
    await waitFor(() => expect(getNight().accessories).toEqual(boxes));
  };
  await is(first);
  return Object.assign(at, { is, plug });
}

const on = () => screen.queryByRole("dialog")?.getAttribute("aria-label") ?? null;
const plain = (it: Element | null | undefined) => it?.textContent?.replace(/\s+/g, " ").trim() ?? null;
/** Each of the telescope's parts there, with its words, and the mark before the last of them. */
const doors = (where: ".over" | ".gear") => [...document.querySelectorAll(`${where} .door`)];
const last = (where: ".over" | ".gear") => [
  plain(doors(where).at(-1)),
  doors(where).at(-1)?.getAttribute("data-state"),
];
/** The line above the sheet. */
const line = () => plain(document.querySelector(".away button"));
/** What the panel says. */
const paragraph = () => plain(document.querySelector(".over h2 + p"));
const panel = () => within(screen.getByRole("dialog", { name: "Dew heaters" }));
const silence = (n: Recorded) => part(n, "scope_node", "down", "Not connected · check that scope-node is running");

/** What the row says of each box, and its mark. */
const ROWS: [Accessory, words: string, mark: string][] = [
  [box(), "Automatic", DOT],
  [box({ levels: [40, 0] }), "Automatic, on", DOT],
  [box({ auto: false, levels: [0, 50] }), "By hand", DOT],
  [box({ auto: false }), "Off, by hand", DOT],
  [state("waiting"), "Plugged in", DOT],
  [state("starting"), "Plugged in", DOT],
  [box({ seen: false }), "New", DOT],
  [state("waiting", { seen: false }), "New", DOT],
  [state("starting", { seen: false }), "New", DOT],
  [state("not_plugged_in"), "Not plugged in", RING],
  [bad("held"), "Not connected", RING],
  [bad("gone"), "Not answering", TRIANGLE],
  [bad("gone", undefined, { state: "not_answering" }), "Not answering", TRIANGLE],
  [bad("no_answer"), "Not answering", TRIANGLE],
  [bad("vanished"), "Not answering", TRIANGLE],
  [bad("no_driver"), "Not answering", TRIANGLE],
  [bad("no_air"), "No air sensor", TRIANGLE],
  [bad("no_current", "A"), "Check socket A", TRIANGLE],
  [bad("off", "B"), "Finder not heated", TRIANGLE],
  [bad("off", "B", { names: [SECONDARY, "telrad"] }), "Telrad not heated", TRIANGLE],
  [bad("off", "B", { names: [SECONDARY, "guide cam"] }), "Guide cam not heated", TRIANGLE],
  [bad("off", "B", { names: [SECONDARY, "guidescope"] }), "Heater B is off", TRIANGLE],
  [bad("off", "B", { names: [SECONDARY] }), "Heater B is off", TRIANGLE],
  [bad("off", "B", { names: [SECONDARY, "Heater B"] }), "Heater B is off", TRIANGLE],
  // Which of the two is meant nobody could tell.
  [bad("off", "B", { names: ["telrad", "telrad"] }), "Heater B is off", TRIANGLE],
  [bad("no_current", "AB"), "Not heating", TRIANGLE],
  [bad("off", "AB"), "Not heating", TRIANGLE],
  // The one heater there is. On the other socket nothing hangs.
  [bad("off", "A", { names: [SECONDARY, ""] }), "Secondary not heated", TRIANGLE],
  // Somebody has just said that nothing hangs there, and the console hasn't judged it anew yet.
  [bad("no_current", "B", { names: [SECONDARY, ""], levels: [100, 100], auto: false }), "By hand", DOT],
  [state("no_link"), "", RING],
];

describe("the row behind the dots", () => {
  it("stands after the camera, in the words and with the mark of each state", async () => {
    const at = await rig(box());
    await more();
    expect(doors(".over").map((door) => plain(door.querySelector("b")))).toEqual([
      "Telescope computer",
      "Mount",
      "Finder camera",
      "Camera",
      "Dew heaters",
    ]);
    for (const [it, words, mark] of ROWS) {
      await at.is(it);
      expect(last(".over"), JSON.stringify(it)).toEqual([`Dew heaters ${words}`.trim(), mark]);
    }
  });

  it("has no words while the telescope's computer does not answer", async () => {
    await rig(bad("gone"), "", night("focused", silence));
    await more();
    expect(last(".over")).toEqual(["Dew heaters", RING]);
  });

  it("is about the box that is plugged in, or else about the one with a problem", async () => {
    const at = await rig(box());
    await more();
    await at.is(bad("gone"), box({ id: "two", levels: [40, 40] }));
    expect(last(".over")).toEqual(["Dew heaters Automatic, on", DOT]);
    await at.is(state("not_plugged_in"), bad("gone", undefined, { id: "two" }));
    expect(last(".over")).toEqual(["Dew heaters Not answering", TRIANGLE]);
    await at.is(state("left_out"), box({ id: "two" }));
    expect(last(".over")).toEqual(["Dew heaters Automatic", DOT]);
  });
});

describe("a telescope without accessories", () => {
  const nowhere = () => expect(document.body.textContent).not.toMatch(/dew heaters/i);

  it.each([
    ["an empty list", () => ({ accessories: [] })],
    ["a console from before", () => new Response("{}", { status: 404 })],
  ])("names no heaters anywhere: %s", async (_, answer) => {
    for (const hash of ["#choose", "#start"]) {
      history.replaceState(null, "", `/${hash}`);
      await open(night("focused"), { answer: { "/api/accessories": answer } });
      const { getNight } = await import("../console");
      await waitFor(() => expect(getNight().accessories).toEqual([]));
      nowhere();
      await more();
      expect(doors(".over")).toHaveLength(4);
      nowhere();
      await tap("Stop the telescope Both motors");
      cleanup();
    }
  });

  it("closes the panel when the list becomes empty", async () => {
    const at = await rig(box());
    await more(/^Dew heaters/);
    expect(on()).toBe("Dew heaters");
    await at.is();
    await waitFor(() => expect(on()).toBe("More"));
    expect(doors(".over")).toHaveLength(4);
  });
});

/** What the line says, where there is one. */
const LINES: [Accessory, string | null][] = [
  [bad("no_current", "A", { likely: true }), "Dew likely: secondary is cold"],
  [bad("off", "A"), "Dew likely: secondary is cold"],
  [bad("off", "B"), "Dew likely: finder is cold"],
  [bad("off", "B", { names: [SECONDARY, "telrad"] }), "Dew likely: telrad is cold"],
  [bad("off", "A", { names: [] }), "Dew likely: heater A is cold"],
  [bad("off", "A", { names: ["guidescope", FINDER] }), "Dew likely: heater A is cold"],
  [bad("off", "A", { names: ["telrad", "telrad"] }), "Dew likely: heater A is cold"],
  [bad("no_current", "AB", { likely: true }), "Dew likely: nothing is heated"],
  [bad("off", "AB"), "Dew likely: nothing is heated"],
  [bad("no_current", "A"), null],
  [bad("no_current", "AB"), null],
  [bad("gone"), "The dew heaters don't answer"],
  [bad("gone", undefined, { state: "not_answering" }), "The dew heaters don't answer"],
  [bad("vanished"), "The dew heaters don't answer"],
  [bad("no_air"), "The dew sensor is missing"],
  [bad("no_answer"), null],
  [bad("no_driver"), null],
  [bad("held"), null],
  [state("no_link"), null],
  [state("not_plugged_in"), null],
  [state("not_plugged_in", { seen: false }), null],
  [box({ seen: false }), "New: dew heaters"],
  [state("waiting", { seen: false }), "New: dew heaters"],
  [state("starting", { seen: false }), "New: dew heaters"],
  [box({ likely: true }), null],
];
const NOT_ANSWERING = "Not answering · check its power and its cable";

describe("the line above the sheet", () => {
  it("comes up in each state where it matters, and in no other", async () => {
    const at = await rig(box(), "#choose");
    for (const [it, words] of LINES) {
      await at.is(it);
      expect(line(), JSON.stringify(it)).toBe(words);
    }
  });

  it("is not there while the telescope's computer does not answer", async () => {
    await rig(bad("off", "A"), "#choose", night("focused", silence));
    expect(line() ?? "").not.toMatch(/dew/i);
  });

  /** Press the line, look at the panel, and go back. */
  async function hear(words: string) {
    expect(line()).toBe(words);
    await press(document.querySelector<HTMLElement>(".away button")!);
    expect(on()).toBe("Dew heaters");
    await tap("Done");
    expect(line()).toBeNull();
  }

  it.each([
    [bad("off", "A"), "Dew likely: secondary is cold", "More. Dew heaters: secondary not heated"],
    [bad("off", "A", { names: [] }), "Dew likely: heater A is cold", "More. Dew heaters: heater A not heated"],
    [bad("off", "AB"), "Dew likely: nothing is heated", "More. Dew heaters: not heating"],
    [bad("gone"), "The dew heaters don't answer", "More. Dew heaters: not answering"],
    [bad("vanished"), "The dew heaters don't answer", "More. Dew heaters: not answering"],
    [bad("no_air"), "The dew sensor is missing", "More. Dew heaters: no air sensor"],
    [state("waiting", { seen: false }), "New: dew heaters", "More"],
  ])("leads to the panel, stays away once pressed, and leaves its mark: %#", async (it, words, dots) => {
    const at = await rig(it, "#choose");
    await hear(words);
    await at.is(it);
    expect(line()).toBeNull();
    expect(button(dots).querySelectorAll(".icon")).toHaveLength(dots === "More" ? 1 : 2);
  });

  it("comes for another heater, although the first was heard", async () => {
    const at = await rig(bad("off", "B"), "#choose");
    await hear("Dew likely: finder is cold");
    await at.is(bad("off", "A"));
    expect(line()).toBe("Dew likely: secondary is cold");
  });

  it("comes for a box that vanishes after its silence was heard, and before the mount's own", async () => {
    const at = await rig(bad("gone"), "#choose");
    await hear("The dew heaters don't answer");
    await passes(at, 30, (n) => part(n, "mount", "down", NOT_ANSWERING));
    await passes(at, 30);
    expect(line()).toBe("The mount doesn't answer");
    await at.is(bad("vanished"));
    expect(line()).toBe("The dew heaters don't answer");
  });

  it("stays away on a page that is opened again, also where the list is the last to be answered", async () => {
    await rig(bad("gone"), "#choose");
    await hear("The dew heaters don't answer");
    cleanup();
    let answered = () => {};
    const wait = new Promise<void>((done) => (answered = done));
    const accessories = [bad("gone")];
    const at = await open(
      night("focused", (n) => void (n.session.time += 200)),
      { answer: { "/api/accessories": () => wait.then(() => ({ accessories })) } },
    );
    await passes(at, 5);
    await act(async () => answered());
    const { getNight } = await import("../console");
    await waitFor(() => expect(getNight().accessories).toEqual(accessories));
    await later(20);
    expect(line()).toBeNull();
    expect(button("More. Dew heaters: not answering")).toBeTruthy();
  });

  /** Quarter to seven on a December morning by the sea, with the Sun on its way up. */
  const DAWN = Date.UTC(2026, 11, 23, 11, 45) / 1000;
  it.each([
    ["the Sun is coming up", (n: Recorded) => void (n.session.time = DAWN), null],
    [
      "a night's list has ended",
      () => {},
      (at: number) => ({ state: "ended", items: [], alerts: [], ended: { at, reason: "done" } }),
    ],
  ])("is only about what matters for flats once %s", async (_, edit, ended) => {
    const when = night("focused", edit);
    const at = await rig(box(), "#choose", when);
    if (ended != null) {
      at.answer["/api/imaging/plan"] = () => ended(when.session.time - 60);
      await act(async () => (await import("../console")).refresh());
      await waitFor(() => expect(line()).toBe("The night is done"));
    }
    for (const [it, words] of LINES) {
      await at.is(it);
      if (words?.startsWith("Dew likely")) expect(line(), JSON.stringify(it)).toBe(words);
      else expect(line() ?? "", JSON.stringify(it)).not.toMatch(/dew/i);
    }
  });
});

const AIR = " Air 4 °C, dew forms at 2 °C.";
const COLD = "The heater on the secondary mirror gets no current. Check its plug in socket A.";
/** What the panel says of each box. */
const PARAGRAPHS: [Accessory, string][] = [
  [box(), `They come on by themselves when dew is near.${AIR}`],
  [box({ air: false }), "They come on by themselves when dew is near."],
  [box({ likely: true }), `Dew is near, but the box hasn't turned them on yet. You can heat by hand.${AIR}`],
  [box({ levels: [0, 40], likely: true }), `They are on, as much as the air needs.${AIR}`],
  [box({ auto: false, levels: [50, 0] }), `By hand, until you set it back to automatic.${AIR}`],
  [box({ auto: false }), `By hand, until you set it back to automatic.${AIR}`],
  [box({ names: ["", ""], levels: [40, 40] }), `Nothing is plugged into its sockets.${AIR}`],
  [
    state("waiting"),
    "The box has power. Its heaters can be read and set once nothing is followed or photographed and no list is on.",
  ],
  [state("starting"), "It is being connected. One moment."],
  [
    state("not_plugged_in"),
    "The box is not plugged in here. On automatic it needs only its 12 V, but nobody can see how it is.",
  ],
  [state("no_link"), "How they are can't be read now."],
  [
    bad("gone"),
    "The box doesn't answer. Is its lamp steady red? Then it has its 12 V, so check its USB cable. If it flashes or is dark, check its 12 V.",
  ],
  ...(["gone", "no_answer"] as const).map((kind): [Accessory, string] => [
    bad(kind, undefined, { state: "not_answering" }),
    "The box has power, but it doesn't answer. When no photograph runs, try again, or pull its USB cable out and put it back.",
  ]),
  [
    bad("held"),
    "The box has power, but it isn't connected by itself any more. Try again when no photograph is due: the mount or a camera may go with it.",
  ],
  [
    bad("vanished"),
    "The box went away while it was being connected. Check its cables. If it stays away, restart the telescope's computer: the mount or a camera may have gone with it.",
  ],
  [
    bad("no_driver"),
    "The program for it is missing on the telescope's computer. Install indi-bin there, then try again.",
  ],
  [bad("no_air"), "The air sensor is missing, so automatic can't tell. Check its plug, or set the heat by hand."],
  [
    bad("no_air", undefined, { auto: false }),
    "The air sensor is missing, so nobody can tell when dew is near. Check its plug.",
  ],
  [bad("no_current", "A"), `${COLD}${AIR}`],
  [bad("no_current", "A", { names: [] }), `Heater A gets no current. Check its plug.${AIR}`],
  [bad("no_current", "A", { names: ["telrad", "telrad"] }), `Heater A gets no current. Check its plug.${AIR}`],
  [
    bad("no_current", "A", { names: ["Main mirror, warm Newton", FINDER] }),
    `The heater on the Main mirror, warm Newton gets no current. Check its plug in socket A.${AIR}`,
  ],
  [bad("no_current", "AB"), `The heaters get no current. Check their plugs.${AIR}`],
  [bad("no_current", "A", { levels: [44, 100] }), `${COLD} Then try half heat.${AIR}`],
  [bad("no_current", "A", { levels: [45, 0] }), `${COLD}${AIR}`],
  [
    bad("no_current", "AB", { levels: [25, 0] }),
    `The heaters get no current. Check their plugs. Then try half heat.${AIR}`,
  ],
  [bad("no_current", "AB", { levels: [25, 50] }), `The heaters get no current. Check their plugs.${AIR}`],
  [
    bad("off", "B"),
    `Dew is likely, and the finder camera isn't heated. Pick a level for it, or go back to automatic.${AIR}`,
  ],
  [
    bad("off", "B", { names: [SECONDARY] }),
    `Dew is likely, and heater B is off. Pick a level for it, or go back to automatic.${AIR}`,
  ],
  [bad("off", "AB"), `Dew is likely, and nothing is heated. Set the heat to automatic.${AIR}`],
];

describe("the panel", () => {
  it("says of each box what to do with one's hands", async () => {
    const at = await rig(box());
    await more(/^Dew heaters/);
    expect(panel().getByRole("heading", { name: "Dew heaters" })).toBeTruthy();
    for (const [it, words] of PARAGRAPHS) {
      await at.is(it);
      expect(paragraph(), JSON.stringify(it)).toBe(words);
    }
  });

  it("has each heater under that on automatic, with how much it heats", async () => {
    const at = await rig(box());
    await more(/^Dew heaters/);
    const heaters = [
      [box({ levels: [40, 0] }), "Secondary mirror 40%", "Finder camera Off for now"],
      [box({ levels: [40, 40], names: [undefined, ""] }), "Heater A 40%"],
      [box({ names: [SECONDARY, SECONDARY] }), "Secondary mirror, A Off for now", "Secondary mirror, B Off for now"],
      [bad("no_current", "A", { levels: [100, 60] }), "Secondary mirror 100%", "Finder camera 60%"],
    ] as const;
    for (const [it, ...words] of heaters) {
      await at.is(it);
      for (const one of words)
        expect(panel().getByText((_, on) => on?.matches(".settings > *") === true && plain(on) === one)).toBeTruthy();
      expect(panel().queryByText(/^Heater B/)).toBeNull();
    }
  });

  it("can't tell how they are while the telescope's computer, or the console, doesn't answer", async () => {
    const at = await rig(box({ levels: [40, 40] }));
    await more(/^Dew heaters/);
    expect(panel().getByText("Finder camera")).toBeTruthy();
    await passes(at, 1, silence);
    await waitFor(() => expect(paragraph()).toBe("Nobody can tell while the telescope's computer doesn't answer."));
    // What was read before is no reading of now.
    expect(panel().queryByText("Finder camera")).toBeNull();
    at.down = true;
    await waitFor(() => expect(paragraph()).toBe("This phone can't reach it now. It keeps trying."), { timeout: 9000 });
  });

  it("is what makes a new box a known one, once it can be read", async () => {
    const SEEN = 'PUT /api/accessories/one {"seen":true}';
    const at = await rig(state("waiting", { seen: false }), "#choose");
    expect(line()).toBe("New: dew heaters");
    await more();
    expect(last(".over")).toEqual(["Dew heaters New", DOT]);
    await press(doors(".over").at(-1) as HTMLElement);
    const others = [
      ...(["waiting", "starting", "not_plugged_in", "no_link"] as const).map((how) => state(how)),
      ...(["gone", "no_answer", "held", "vanished", "no_driver", "no_air"] as const).map((kind) => bad(kind)),
      bad("no_current", "A"),
      bad("off", "AB"),
    ];
    for (const it of others) await at.is({ ...it, seen: false });
    expect(at.told).toEqual([]);
    await at.plug(box({ seen: false }));
    await waitFor(() => expect(at.told).toEqual([SEEN]));
    await tap("Done");
    expect(line()).toBeNull();
    await more();
    expect(last(".over")).toEqual(["Dew heaters Automatic", DOT]);
    expect(at.told).toEqual([SEEN]);
  });

  it("asks only once, and says nothing, where that is refused", async () => {
    const at = await rig(state("waiting", { seen: false }));
    at.refuse.push(["/api/accessories/one", 500, "it could not be written down"]);
    await more(/^Dew heaters/);
    await at.is(box({ seen: false }));
    await waitFor(() => expect(at.told).toHaveLength(1));
    await at.is(box({ seen: false, levels: [40, 40] }));
    expect(at.told).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(paragraph()).toBe(`They are on, as much as the air needs.${AIR}`);
  });
});

describe("Start", () => {
  it("has the row last among the parts, only while there is something to know", async () => {
    const at = await rig(box(), "#start");
    for (const [it, words, mark] of ROWS) {
      await at.is(it);
      const quiet = ["Automatic", "Automatic, on", "Plugged in", ""].includes(words);
      const expected = quiet ? ["Camera 20 °C, not cooled", DOT] : [`Dew heaters ${words}`, mark];
      expect(last(".gear"), JSON.stringify(it)).toEqual(expected);
    }
  });

  it("does not have it while the telescope's computer does not answer", async () => {
    await rig(bad("gone"), "#start", night("focused", silence));
    expect(plain(document.querySelector(".gear"))).toMatch(/Camera/);
    expect(plain(document.querySelector(".gear"))).not.toMatch(/Dew/);
  });

  const RESTART = "Restart the telescope's computer.";
  it.each([
    ["mount", NOT_ANSWERING, "Mount not answering", /^Mount/, "It doesn't answer."],
    [
      "finder_camera",
      "No frame for 40 s · check its cable",
      "No pictures from the finder",
      /^Finder camera/,
      "No pictures.",
    ],
    ["imaging_camera", "Not answering · check its cable", "Camera not answering", /^Camera/, "It doesn't answer."],
  ])(
    "has the computer restarted where a box that vanished took this with it: %s",
    async (key, words, title, row, how) => {
      const at = await rig(
        bad("gone"),
        "#start",
        night("focused", (n) => part(n, key, "down", words)),
      );
      await passes(at, 15);
      await waitFor(() => expect(headline()).toBe(title));
      const help = () => plain(document.querySelector(".say p"));
      // Any other time it is its own cable.
      expect(help()).toMatch(key === "mount" ? /^Is its 12 V on\? .*cable\./ : /^Check its .*cable\./);
      await at.is(bad("vanished"));
      expect(help()).toBe(RESTART);
      await more(row);
      expect(paragraph()).toBe(`${how} ${RESTART}`);
    },
  );

  it("puts a silent mount down to the 12 V all the same where the camera isn't cold either", async () => {
    const both = night("focused", (n) => {
      part(n, "mount", "down", NOT_ANSWERING);
      Object.assign(n.imaging["settings"] as object, { cooler_on: true, set_temp_c: -10 });
      Object.assign(n.imaging["status"] as object, { temp_c: 12, set_temp_c: -10 });
      part(n, "imaging_camera", "look", "Ready · 12.0 °C, cooler 100 % · not holding its set point of -10.0 °C");
    });
    const at = await rig(bad("vanished"), "#start", both);
    await passes(at, 15);
    await more(/^Mount/);
    expect(paragraph()).toMatch(/Both hang on the same 12 V\./);
  });
});

describe("the documents", () => {
  const read = (path: string) => readFileSync(`${import.meta.dirname}/${path}`, "utf8");
  const tour = read("../../../../../docs/console-tour.md");
  const section = (title: string) =>
    tour
      .split(/^## /m)
      .find((part) => part.startsWith(title))!
      .replace(/\s+/g, " ");

  it("have the heaters in the tour of the page", () => {
    expect(section("Behind the dots")).toMatch(/\| \*\*Dew heaters\*\* \|/);
    const wrong = section("When something is wrong");
    for (const said of [
      "Dew likely: secondary is cold",
      "The dew heaters don't answer",
      "The dew sensor is missing",
      "only noticed at half heat or more",
      "its lamp is steady red",
      "Restart the telescope's computer",
      "the mount or a camera went with it",
    ])
      expect(wrong).toContain(said);
  });

  it("have dew.ts in the page's own table", () => {
    expect(read("../README.md")).toMatch(/^\| `dew\.ts` +\| \S/m);
  });
});
