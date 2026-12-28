// What each socket warms, and help for a box that is silent (099 US10): the question in the dew heaters' panel, trying
// the box again, forgetting it, and leaving it out for the night. The words expected here are the ones spec.md lists.
import { readFileSync } from "node:fs";
import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Accessory, DewView, Problem } from "../api";
import { button, fresh, later, more, night, open, press, tap } from "./page";

fresh();

const [RING, TRIANGLE] = ["ahead", "look"];
const [SECONDARY, FINDER] = ["Secondary mirror", "Finder camera"];
type Change = Omit<Partial<Accessory>, "dew"> & {
  names?: [a?: string | undefined, b?: string | undefined];
  levels?: [a: number, b: number];
} & Partial<Pick<DewView, "auto" | "likely">>;

/** A box that has been seen, on automatic in dry air, whose heaters nobody has named, but for what is said. */
function box(change: Change = {}): Accessory {
  const { names = [], levels = [0, 0], auto = true, likely = false, ...own } = change;
  const heaters = ["A", "B"].map((socket, i) => ({
    ...{ socket, percent: levels[i]!, amps: 0 },
    ...(names[i] != null && { name: names[i] }),
  }));
  const it = { id: "one", kind: "dew_heaters", model: "A box", state: "ready", seen: true, ...own } as Accessory;
  const dew = { auto, likely, heaters, air_c: 4, humidity: 88, dew_point_c: 2.2 };
  return it.state === "ready" ? { ...it, dew } : it;
}
const named = (change: Change = {}) => box({ names: [SECONDARY, FINDER], ...change });
const state = (state: Accessory["state"], kind?: Problem["kind"], change: Change = {}) =>
  box({ state, ...(kind != null && { problem: { kind } }), ...change });
const bad = (kind: Problem["kind"], sockets?: string, change: Change = {}) =>
  box({ problem: { kind, ...(sockets != null && { sockets: [...sockets] }) }, ...change });

/** The page on a night with this plugged in, and its panel open unless something else is to be looked at first. */
async function rig(first: Accessory, hash?: string) {
  history.replaceState(null, "", `/${hash ?? ""}`);
  let accessories = [first];
  /** What the console says once it was told something other than a name. */
  const then: { list: Accessory[] } = { list: [] };
  const other = () => ({ accessories: (accessories = then.list) });
  const at = await open(night("focused"), {
    answer: {
      "/api/accessories": () => ({ accessories }),
      "PUT /api/accessories/one": () => {
        const { names } = JSON.parse(at.told.at(-1)!.replace(/^\S+ \S+ /, "")) as { names?: Record<string, string> };
        if (names == null) return other();
        const heaters = accessories[0]!.dew!.heaters.map((h) => ({ ...h, name: names[h.socket] ?? h.name }));
        // It judges what is wrong only at its next look at the box.
        accessories = [{ ...accessories[0]!, dew: { ...accessories[0]!.dew!, heaters } } as Accessory];
        return { accessories };
      },
      "POST /api/accessories/one/use": other,
      "DELETE /api/accessories/one": other,
    },
  });
  /** From now on it is like that, and the page knows. */
  const is = async (...boxes: Accessory[]) => {
    accessories = boxes;
    const { refresh, getNight } = await import("../console");
    await act(async () => refresh());
    await waitFor(() => expect(getNight().accessories).toEqual(boxes));
  };
  await is(first);
  if (hash == null) await more(/^Dew heaters/);
  return Object.assign(at, { is, then });
}

const plain = (it: Element | null | undefined) => it?.textContent?.replace(/\s+/g, " ").trim() ?? null;
const paragraph = () => plain(document.querySelector(".over h2 + p"));
const panel = () => within(screen.getByRole("dialog", { name: "Dew heaters" }));
const line = () => plain(document.querySelector(".away button"));
const last = (where: ".over" | ".gear") => {
  const door = [...document.querySelectorAll(`${where} .door`)].at(-1);
  return [plain(door), door?.getAttribute("data-state")];
};

/** A row of the panel, or null where it isn't there. */
const row = (name: string) => panel().queryByRole("button", { name: new RegExp(`^${name}`) });
/** What stands in small under its name. */
const small = (name: string) => plain(row(name)?.querySelector("small"));
const socket = (letter: string) => panel().queryByRole("group", { name: `Socket ${letter}` });
const asked = () => [socket("A"), socket("B")].map((it) => it != null);
const answers = (letter: string) => within(socket(letter)!).getAllByRole("button");
const picked = (letter: string) =>
  answers(letter)
    .filter((it) => it.getAttribute("aria-pressed") === "true")
    .map(plain);
const answer = (letter: string, words: string) => press(within(socket(letter)!).getByRole("button", { name: words }));
/** One stands before the other. */
const inOrder = (...them: (Element | null)[]) =>
  them.every(
    (it, i) => i === 0 || (them[i - 1]!.compareDocumentPosition(it!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  );
/** The level of a heater, in words. */
const level = (words: string) =>
  panel().queryByText((_, on) => on?.matches(".settings > *") === true && plain(on) === words);
/** A name that the page sends. */
const PUT = (names: Record<string, string>) => `PUT /api/accessories/one ${JSON.stringify({ names })}`;

const QUESTION = "What does each one warm?";
const AIR = "Air 4 °C, dew forms at 2 °C.";

describe("the question what each socket warms", () => {
  it("is asked of a box on automatic without a problem, whose heaters have no names", async () => {
    const at = await rig(box());
    for (const [it, says] of [
      [box(), "They come on by themselves when dew is near."],
      [box({ levels: [40, 40] }), "They are on, as much as the air needs."],
      [box({ likely: true }), "Dew is near, but the box hasn't turned them on yet. You can heat by hand."],
    ] as const) {
      await at.is(it);
      expect(paragraph()).toBe(`${says} ${AIR} ${QUESTION}`);
      for (const letter of ["A", "B"]) {
        expect(plain(socket(letter)!.parentElement)).toMatch(new RegExp(`^Socket ${letter}`));
        expect(socket(letter)!.parentElement!.className).toBe("warms");
        expect(answers(letter).map(plain)).toEqual(["Secondary", "Finder", "Other", "Nothing"]);
        expect(picked(letter)).toEqual([]);
      }
      // They stand in place of the levels.
      expect(panel().queryByText(/^Heater [AB]/)).toBeNull();
      expect(row("What they warm")).toBeNull();
    }
    expect(at.told).toEqual([]);
  });

  it("is asked by itself only once: neither with one answer, nor of heaters that go by their letters", async () => {
    const at = await rig(box({ names: [""] }));
    for (const names of [[""], [SECONDARY], ["Heater A", "Heater B"]] as [string][]) {
      await at.is(box({ names }));
      expect(paragraph()).toBe(`They come on by themselves when dew is near. ${AIR}`);
      expect(asked()).toEqual([false, false]);
      expect(row("What they warm")).toBeTruthy();
    }
  });

  it("takes one press for both, which stand picked until the panel is closed", async () => {
    const at = await rig(box());
    await answer("A", "Secondary");
    await waitFor(() => expect([picked("A"), picked("B")]).toEqual([["Secondary"], ["Finder"]]));
    expect(at.told).toEqual([PUT({ A: SECONDARY, B: FINDER })]);
    await at.is(named({ levels: [40, 40] }));
    expect([picked("A"), picked("B")]).toEqual([["Secondary"], ["Finder"]]);
    // It has its answer.
    expect(paragraph()).toBe(`They are on, as much as the air needs. ${AIR}`);
    await answer("B", "Nothing");
    await waitFor(() => expect([picked("A"), picked("B")]).toEqual([["Secondary"], ["Nothing"]]));
    expect(at.told.slice(1)).toEqual([PUT({ B: "" })]);
    await tap("Done");
    await more(/^Dew heaters/);
    expect(asked()).toEqual([false, false]);
    expect(paragraph()).not.toContain(QUESTION);
  });

  it.each([
    ["Nothing", ""],
    ["Other", "Heater A"],
  ])("fills in nothing where the first answer is %s, and still asks of the other", async (words, name) => {
    const at = await rig(box());
    await answer("A", words);
    await waitFor(() => expect(picked("A")).toEqual([words]));
    expect(at.told).toEqual([PUT({ A: name })]);
    expect(picked("B")).toEqual([]);
    expect(paragraph()).toContain(QUESTION);
  });

  it("puts a wrong first answer right with one press", async () => {
    const at = await rig(box());
    await answer("A", "Finder");
    await waitFor(() => expect(picked("B")).toEqual(["Secondary"]));
    await answer("A", "Secondary");
    await waitFor(() => expect([picked("A"), picked("B")]).toEqual([["Secondary"], ["Finder"]]));
    expect(at.told).toEqual([PUT({ A: FINDER, B: SECONDARY }), PUT({ A: SECONDARY, B: FINDER })]);
  });

  it("leaves an answer alone that somebody has pressed, and sends none that stands already", async () => {
    const at = await rig(box());
    await answer("B", "Nothing");
    await waitFor(() => expect(picked("B")).toEqual(["Nothing"]));
    await answer("B", "Secondary");
    await waitFor(() => expect(picked("A")).toEqual(["Finder"]));
    await answer("A", "Secondary");
    await waitFor(() => expect(picked("A")).toEqual(["Secondary"]));
    expect(picked("B")).toEqual(["Secondary"]);
    await answer("A", "Secondary");
    await later(20);
    expect(at.told).toEqual([PUT({ B: "" }), PUT({ A: FINDER, B: SECONDARY }), PUT({ A: SECONDARY })]);
  });
});

describe("the row What they warm", () => {
  it("stands under the levels of a box that can be read, whatever is the matter with it", async () => {
    const at = await rig(named());
    const NAMES = "A: secondary mirror, B: finder camera";
    for (const [it, first, says] of [
      [named(), "Secondary mirror Off for now", NAMES],
      [named({ auto: false, levels: [50, 0] }), "Secondary mirror 50%", NAMES],
      [bad("no_current", "A", { names: [SECONDARY, FINDER], levels: [100, 100] }), "Secondary mirror 100%", NAMES],
      [bad("no_air", undefined, { names: [SECONDARY, FINDER] }), "Finder camera Off for now", NAMES],
      [bad("off", "B", { names: [SECONDARY, FINDER], auto: false }), "Finder camera Off", NAMES],
      [box({ names: [SECONDARY, ""] }), "Secondary mirror Off for now", "A: secondary mirror, B: nothing"],
      [box({ names: [SECONDARY, "Heater B"] }), "Heater B Off for now", "A: secondary mirror, B: something else"],
      [box({ names: ["Guide scope", FINDER] }), "Guide scope Off for now", "A: Guide scope, B: finder camera"],
      [box({ names: [SECONDARY], auto: false }), "Heater B Off", "A: secondary mirror, B: not named yet"],
      [box({ names: [SECONDARY] }), "Heater B Off for now", "A: secondary mirror, B: not named yet"],
      [bad("no_air"), "Heater B Off for now", "A: not named yet, B: not named yet"],
    ] as const) {
      await at.is(it);
      expect(small("What they warm"), JSON.stringify(it)).toBe(says);
      expect(inOrder(level(first), row("What they warm")), JSON.stringify(it)).toBe(true);
      expect(asked()).toEqual([false, false]);
    }
    // Then there are no levels, and the way back is there all the same.
    await at.is(box({ names: ["", ""] }));
    expect(small("What they warm")).toBe("A: nothing, B: nothing");
  });

  it.each([
    [named(), ["Secondary"], ["Finder"]],
    [box({ names: ["Heater A", ""], auto: false }), ["Other"], ["Nothing"]],
    [box({ names: ["Guide scope", FINDER] }), [], ["Finder"]],
    [bad("no_current", "A", { names: [SECONDARY], levels: [100, 100] }), ["Secondary"], []],
  ])("shows the answers there are, and leaves the paragraph as it was: %#", async (it, a, b) => {
    const at = await rig(it);
    const before = paragraph();
    await tap(/^What they warm/);
    expect([picked("A"), picked("B")]).toEqual([a, b]);
    expect(paragraph()).toBe(before);
    expect(paragraph()).not.toContain(QUESTION);
    expect([row("What they warm"), row("Not tonight")]).toEqual([null, null]);
    expect(at.told).toEqual([]);
  });

  it("changes one answer alone, where the other is another one", async () => {
    const at = await rig(named());
    await tap(/^What they warm/);
    await answer("B", "Other");
    await waitFor(() => expect(picked("B")).toEqual(["Other"]));
    expect(at.told).toEqual([PUT({ B: "Heater B" })]);
  });

  it("is all there is of it beside a problem, or by hand: nothing is asked", async () => {
    const at = await rig(box({ auto: false }));
    for (const it of [
      box({ auto: false }),
      box({ auto: false, levels: [50, 50], likely: true }),
      bad("no_current", "A", { levels: [100, 100] }),
      bad("no_air"),
      bad("off", "AB", { auto: false, likely: true }),
    ]) {
      await at.is(it);
      expect(asked(), JSON.stringify(it)).toEqual([false, false]);
      expect(paragraph()).not.toContain(QUESTION);
      expect(row("What they warm")).toBeTruthy();
    }
  });

  it.each([[[SECONDARY]], [[]]] as [names: [string?]][])(
    "ends a problem that is about nothing, before the console has judged it anew: %s",
    async (names) => {
      const it = bad("no_current", "B", { names, levels: [100, 100] });
      const at = await rig(it);
      expect(paragraph()).toBe(`Heater B gets no current. Check its plug. ${AIR}`);
      await tap(/^What they warm/);
      await answer("B", "Nothing");
      await waitFor(() => expect(paragraph()).toBe(`They are on, as much as the air needs. ${AIR}`));
      expect(at.told).toEqual([PUT({ B: "" })]);
      const { getNight } = await import("../console");
      expect(getNight().accessories![0]!.problem).toEqual({ kind: "no_current", sockets: ["B"] });
      expect(picked("B")).toEqual(["Nothing"]);
      // The page is whole.
      await tap("Done");
      await more();
      expect(last(".over")).toEqual(["Dew heaters Automatic, on", "up"]);
    },
  );
});

const ONCE = "Once nothing is followed or photographed";
const NOBODY_SAYS = "Nothing is said about them until tomorrow";

describe("a box that is silent", () => {
  it.each([
    ["gone", ONCE],
    ["no_answer", ONCE],
    ["held", ONCE],
    ["no_driver", "Once it is there"],
  ] as const)("can be tried again: %s", async (kind, words) => {
    const at = await rig(state("not_answering", kind));
    expect(small("Try again")).toBe(words);
    expect(row("Forget it")).toBeNull();
    at.then.list = [state("waiting")];
    await press(row("Try again")!);
    await waitFor(() => expect(paragraph()).toMatch(/^The box has power\. Its heaters can be read/));
    expect(at.told).toEqual(["POST /api/accessories/one/use"]);
    expect(row("Try again")).toBeNull();
  });

  it.each([undefined, "gone"] as const)("can be forgotten once it is not plugged in: %s", async (kind) => {
    const at = await rig(state("not_plugged_in", kind));
    expect(small("Forget it")).toBe("It is new again once it is plugged in");
    expect(row("Try again")).toBeNull();
    await press(row("Forget it")!);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Dew heaters" })).toBeNull());
    expect(at.told).toEqual(["DELETE /api/accessories/one"]);
    expect(screen.getByRole("dialog", { name: "More" }).textContent).not.toMatch(/dew heaters/i);
  });

  it("has neither in any other state", async () => {
    const at = await rig(named());
    for (const it of [
      state("waiting"),
      state("starting"),
      state("no_link"),
      state("not_plugged_in", "vanished"),
      state("left_out"),
      state("left_out", "vanished"),
      box(),
      named(),
      named({ auto: false }),
      bad("no_air"),
      bad("no_current", "A", { levels: [100, 100] }),
      bad("off", "AB", { auto: false, likely: true }),
    ]) {
      await at.is(it);
      expect([row("Try again"), row("Forget it")], JSON.stringify(it)).toEqual([null, null]);
    }
  });

  it("says on its panel why it is refused, until something else is asked", async () => {
    const at = await rig(state("not_answering", "gone"));
    at.refuse.push(["/api/accessories/one/use", 409, "it is not plugged in"]);
    await press(row("Try again")!);
    await waitFor(() => expect(panel().getByRole("alert").textContent).toBe("It is not plugged in."));
    at.then.list = [state("starting")];
    await press(row("Try again")!);
    await waitFor(() => expect(paragraph()).toBe("It is being connected. One moment."));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(at.told).toHaveLength(2);
  });

  it("is asked once however often it is pressed, holds up no other button, and says later whose refusal it is", async () => {
    const at = await rig(state("not_answering", "gone"));
    let answered = () => {};
    const wait = new Promise<void>((done) => (answered = done));
    const no = () => new Response(JSON.stringify({ error: "it is not plugged in" }), { status: 409 });
    at.answer["POST /api/accessories/one/use"] = () => wait.then(no);
    for (let i = 0; i < 2; i += 1) await press(row("Try again")!);
    expect(at.told).toEqual(["POST /api/accessories/one/use"]);
    await tap("Done");
    const others = [...document.querySelectorAll<HTMLButtonElement>("button")];
    expect(others.filter((it) => it.disabled || it.ariaBusy === "true").map(plain)).toEqual([]);
    await act(async () => answered());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Dew heaters: It is not plugged in."));
  });
});

describe("not tonight", () => {
  const AFTER = [
    [state("waiting"), null, null],
    [named(), "What they warm", null],
    [named({ auto: false }), "What they warm", null],
    [bad("no_current", "A", { levels: [100, 100] }), "What they warm", null],
    [bad("no_air"), "What they warm", null],
    [bad("off", "AB", { auto: false, likely: true }), "What they warm", null],
    ...(["gone", "no_answer", "held", "no_driver"] as const).map(
      (kind) => [state("not_answering", kind), "Try again", null] as const,
    ),
    [state("not_plugged_in", "gone"), null, "Forget it"],
  ] as const;

  it("can be said wherever something may still be said about them, and in no other state", async () => {
    const at = await rig(named());
    for (const [it, before, after] of AFTER) {
      await at.is(it);
      expect(small("Not tonight"), JSON.stringify(it)).toBe(NOBODY_SAYS);
      const rows = [before, "Not tonight", after].filter((name) => name != null).map(row);
      expect(inOrder(...rows), JSON.stringify(it)).toBe(true);
    }
    for (const it of [
      state("starting"),
      state("no_link"),
      state("not_plugged_in"),
      state("not_plugged_in", "vanished"),
      state("left_out"),
      state("left_out", "vanished"),
    ]) {
      await at.is(it);
      expect(row("Not tonight"), JSON.stringify(it)).toBeNull();
    }
    // Nor beside the sockets.
    await at.is(box());
    expect([...asked(), row("Not tonight")]).toEqual([true, true, null]);
  });

  const LEFT_OUT =
    "You left them out for tonight, so nothing is said about them. That turns nothing off: with its 12 V the box goes on as it was.";

  it("leaves them out with one press, and takes them back with another", async () => {
    const at = await rig(named());
    at.then.list = [state("left_out")];
    await press(row("Not tonight")!);
    await waitFor(() => expect(paragraph()).toBe(LEFT_OUT));
    expect(at.told).toEqual(['PUT /api/accessories/one {"tonight":false}']);
    expect(small("Use them tonight")).toBe("Tomorrow they are back by themselves");
    for (const other of ["What they warm", "Not tonight", "Try again", "Forget it"]) expect(row(other)).toBeNull();
    at.then.list = [named()];
    await press(row("Use them tonight")!);
    await waitFor(() => expect(paragraph()).toBe(`They come on by themselves when dew is near. ${AIR}`));
    expect(at.told.slice(1)).toEqual(['PUT /api/accessories/one {"tonight":true}']);
    expect(row("Use them tonight")).toBeNull();
  });

  it.each([true, false])("is said behind the dots alone, whether it was seen or not: %s", async (seen) => {
    const at = await rig(state("left_out", undefined, { seen }), "#start");
    expect(last(".gear")[0]).toMatch(/^Camera/);
    await more();
    expect(last(".over")).toEqual(["Dew heaters Not tonight", RING]);
    await tap("Stop the telescope Both motors");
    await at.is(state("left_out", undefined, { seen }));
    expect(document.querySelector(".gear")?.textContent ?? "").not.toMatch(/dew/i);
    expect(at.told.filter((it) => it.includes("accessories"))).toEqual([]);
  });

  it("takes away the triangle that a pressed line has left", async () => {
    const off = bad("off", "A", { names: [SECONDARY, FINDER], auto: false, likely: true });
    const at = await rig(off, "#choose");
    expect(line()).toBe("Dew likely: secondary is cold");
    await press(document.querySelector<HTMLElement>(".away button")!);
    await tap("Done");
    expect(button("More. Dew heaters: secondary not heated").querySelectorAll(".icon")).toHaveLength(2);
    for (const seen of [true, false]) {
      await at.is(state("left_out", undefined, { seen }));
      expect(line()).toBeNull();
      expect(button("More").querySelectorAll(".icon")).toHaveLength(1);
    }
  });

  it("doesn't keep quiet about one that vanished", async () => {
    const at = await rig(state("left_out", "vanished"), "#choose");
    expect(line()).toBe("The dew heaters don't answer");
    await press(document.querySelector<HTMLElement>(".away button")!);
    expect(paragraph()).toMatch(/^The box went away while it was being connected\. Check its cables\./);
    expect(small("Use them tonight")).toBe("Tomorrow they are back by themselves");
    await tap("Done");
    expect(button("More. Dew heaters: not answering")).toBeTruthy();
    await more();
    expect(last(".over")).toEqual(["Dew heaters Not answering", TRIANGLE]);
    await press([...document.querySelectorAll<HTMLElement>(".over .door")].at(-1)!);
    at.then.list = [state("not_plugged_in", "vanished")];
    await press(row("Use them tonight")!);
    await waitFor(() => expect(row("Use them tonight")).toBeNull());
    expect(at.told).toEqual(['PUT /api/accessories/one {"tonight":true}']);
  });
});

it("is all in the tour of the page", () => {
  const tour = readFileSync(`${import.meta.dirname}/../../../../../docs/console-tour.md`, "utf8");
  const dots = tour
    .split(/^## /m)
    .find((part) => part.startsWith("Behind the dots"))!
    .replace(/\s+/g, " ");
  for (const said of [
    "What does each one warm?",
    "**What they warm**",
    "**Try again**",
    "**Forget it**",
    "**Not tonight**",
    "**Use them tonight**",
    "**Other** keeps the socket's letter",
    "a box once forgotten asks again",
    "**Not tonight** leaves the heat as it is",
  ])
    expect(dots).toContain(said);
});
