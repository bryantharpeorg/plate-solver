// The heat, set by hand on the dew heaters' panel (099 US11): looking at the levels sets nothing, one tap sets one, and
// nothing else on the page waits for it. The words expected here are the ones spec.md lists.
import { readFileSync } from "node:fs";
import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Accessory, DewView, Problem } from "../api";
import { fresh, later, more, night, open, press, stop, tap, type Name } from "./page";

fresh();

const [SECONDARY, FINDER] = ["Secondary mirror", "Finder camera"];
type Change = {
  names?: string[];
  levels?: [a: number, b: number];
  problem?: Problem;
} & Partial<Pick<DewView, "auto" | "likely">>;
/** A named box that has been seen, on automatic in dry air with both at 0 %, but for what is said. */
function box({ names = [SECONDARY, FINDER], levels = [0, 0], problem, auto = true, likely = false }: Change = {}) {
  const heaters = ["A", "B"].map((socket, i) => ({
    ...{ socket, percent: levels[i]!, amps: 0 },
    ...(names[i] != null && { name: names[i] }),
  }));
  const dew = { auto, likely, heaters, air_c: 4, humidity: 88, dew_point_c: 2.2 };
  const it = { id: "one", kind: "dew_heaters", model: "A box", state: "ready", seen: true, dew };
  return { ...it, ...(problem != null && { problem }) } as Accessory;
}
const byHand = (a: number, b: number, change: Change = {}) => box({ auto: false, levels: [a, b], ...change });

const HEAT = "/api/accessories/one/dew";
/** What the page sends for a level, or to go back to automatic. */
const PUT = (heat: object) => `PUT ${HEAT} ${JSON.stringify(heat)}`;

/** The page with this box plugged in, and its panel open. The box does what it is told, unless `at.refuse` has it. */
async function rig(first: Accessory, name: Name = "focused") {
  history.replaceState(null, "", "/");
  let accessories = [first];
  /** What a setting makes of the box, where that is not what was asked. */
  const then: { is?: Accessory } = {};
  const at = await open(night(name), {
    answer: {
      "/api/accessories": () => ({ accessories }),
      [`PUT ${HEAT}`]: () => {
        const { percent } = JSON.parse(at.told.at(-1)!.replace(/^\S+ \S+ /, "")) as {
          percent?: Record<string, number>;
        };
        const dew = accessories[0]!.dew!;
        // On automatic it finds the air dry.
        const heaters = dew.heaters.map((h) => ({
          ...h,
          percent: percent != null ? (percent[h.socket] ?? h.percent) : 0,
        }));
        accessories = [then.is ?? { ...accessories[0]!, dew: { ...dew, auto: percent == null, heaters } }];
        return { accessories };
      },
    },
  });
  /** From now on it is like that, whoever has set it, and the page knows. */
  const is = async (it: Accessory) => {
    accessories = [it];
    const { refresh, getNight } = await import("../console");
    await act(async () => refresh());
    await waitFor(() => expect(getNight().accessories).toEqual([it]));
  };
  /** The next setting is answered only once this is called: as the box answers, or with a refusal. */
  const held = () => {
    const answer = at.answer[`PUT ${HEAT}`]!;
    let let_go = (_: Response | null) => {};
    const wait = new Promise<Response | null>((done) => (let_go = done));
    at.answer[`PUT ${HEAT}`] = async () => {
      at.answer[`PUT ${HEAT}`] = answer;
      return (await wait) ?? answer();
    };
    return (error?: string) =>
      act(async () => let_go(error != null ? new Response(JSON.stringify({ error }), { status: 502 }) : null));
  };
  await is(first);
  await more(/^Dew heaters/);
  return Object.assign(at, { is, held, then });
}

const plain = (it: Element | null | undefined) => it?.textContent?.replace(/\s+/g, " ").trim() ?? null;
const paragraph = () => plain(document.querySelector(".over h2 + p"));
const panel = () => within(screen.getByRole("dialog", { name: "Dew heaters" }));
const group = (name: string) => panel().queryByRole("group", { name });
const buttons = (name: string) => within(group(name)!).getAllByRole<HTMLButtonElement>("button");
/** What can be picked there, with a star at what is, or null where it isn't there. */
const choice = (name: string) =>
  group(name) &&
  buttons(name)
    .map((it) => `${plain(it)}${it.getAttribute("aria-pressed") === "true" ? "*" : ""}`)
    .join(" ");
const pick = (name: string, words: string) => press(within(group(name)!).getByRole("button", { name: words }));
/** What is on show: what is picked for the heat, and the levels or the sockets under that. */
const shows = () => ({
  heat: choice("Heat"),
  levels: [choice(SECONDARY), choice(FINDER)],
  sockets: [group("Socket A"), group("Socket B")].map((it) => it != null),
});

const [AUTOMATIC, BY_HAND] = ["Automatic* By hand", "Automatic By hand*"];
const NONE = [null, null];
const OFF = "Off* Low Half Full";
/** Its levels in words, and the levels to pick from in their place. */
const WORDS = { heat: AUTOMATIC, levels: NONE, sockets: [false, false] };
const LEVELS = { heat: BY_HAND, levels: [OFF, OFF], sockets: [false, false] };
const SOCKETS = { heat: AUTOMATIC, levels: NONE, sockets: [true, true] };

const AIR = "Air 4 °C, dew forms at 2 °C.";
const PICK = `Pick a level. Until then they stay automatic. ${AIR}`;
const SET = `By hand, until you set it back to automatic. ${AIR}`;
const DRY = `They come on by themselves when dew is near. ${AIR}`;
const [ASKS, NO] = [`${DRY} What does each one warm?`, "It didn't take that. It is still at 60% and 60%"];

describe("a look at the levels", () => {
  it("sets nothing, and neither does going back, or closing the panel", async () => {
    const at = await rig(box());
    expect([shows(), paragraph()]).toEqual([WORDS, DRY]);
    await pick("Heat", "By hand");
    expect([shows(), paragraph()]).toEqual([LEVELS, PICK]);
    await pick("Heat", "Automatic");
    expect([shows(), paragraph()]).toEqual([WORDS, DRY]);
    expect(panel().getByText(SECONDARY).textContent).toBe("Secondary mirror Off for now");
    await pick("Heat", "By hand");
    await tap("Done");
    await more(/^Dew heaters/);
    expect([shows(), paragraph()]).toEqual([WORDS, DRY]);
    expect(at.told).toEqual([]);
  });

  it.each([
    { kind: "no_air" },
    { kind: "no_current", sockets: ["A"] },
    { kind: "no_current", sockets: ["A", "B"] },
  ] as Problem[])("says so whatever is the matter with the box: %j", async (problem) => {
    const at = await rig(box({ problem }));
    const before = paragraph();
    expect(before).not.toContain("Pick a level");
    await pick("Heat", "By hand");
    expect([shows(), paragraph()]).toEqual([LEVELS, PICK]);
    await pick("Heat", "Automatic");
    expect([shows(), paragraph()]).toEqual([WORDS, before]);
    expect(at.told).toEqual([]);
  });

  it("has the levels in place of the question what each socket warms, which is there again afterwards", async () => {
    const at = await rig(box({ names: [] }));
    expect([shows(), paragraph()]).toEqual([SOCKETS, ASKS]);
    await pick("Heat", "By hand");
    expect([shows(), paragraph()]).toEqual([{ ...LEVELS, levels: NONE }, PICK]);
    expect([choice("Heater A"), choice("Heater B")]).toEqual([OFF, OFF]);
    await pick("Heat", "Automatic");
    expect([shows(), paragraph()]).toEqual([SOCKETS, ASKS]);
    expect(at.told).toEqual([]);
    // Answered or not, it stays until the panel is closed.
    await at.is(box());
    await pick("Heat", "By hand");
    expect(shows()).toEqual(LEVELS);
    await pick("Heat", "Automatic");
    expect([shows(), paragraph()]).toEqual([SOCKETS, DRY]);
  });

  it.each([
    ["named", box(), box(), WORDS],
    ["without names", box({ names: [], problem: { kind: "no_air" } }), box({ names: [] }), SOCKETS],
    ["by hand", byHand(0, 0), box(), WORDS],
  ])("puts away the sockets that somebody has opened: %s", async (_, it, then, after) => {
    const at = await rig(it);
    await tap(/^What they warm/);
    const opened = { ...SOCKETS, heat: it.dew!.auto ? AUTOMATIC : BY_HAND };
    expect(shows()).toEqual(opened);
    await pick("Heat", "By hand");
    expect(shows().sockets).toEqual([false, false]);
    expect(
      panel()
        .getAllByRole("group")
        .map((it) => it.ariaLabel),
    ).toHaveLength(3);
    await tap(/^What they warm/);
    expect(shows()).toEqual(opened);
    expect(at.told).toEqual([]);
    // Then the panel is as if it was opened only now, also straight from the sockets.
    await at.is({ ...then, dew: { ...then.dew!, auto: it.dew!.auto } });
    await pick("Heat", "Automatic");
    await waitFor(() => expect(shows()).toEqual(after));
    expect(at.told).toEqual(it.dew!.auto ? [] : [PUT({ auto: true })]);
  });

  it("ends with What they warm, which sends nothing", async () => {
    const at = await rig(box());
    await pick("Heat", "By hand");
    await tap(/^What they warm/);
    expect([shows(), paragraph()]).toEqual([SOCKETS, DRY]);
    expect(at.told).toEqual([]);
  });

  it("says to pick one only while the box is on automatic and there is one to pick", async () => {
    const at = await rig(box());
    await pick("Heat", "By hand");
    await at.is(byHand(0, 50));
    expect([shows(), paragraph()]).toEqual([{ ...LEVELS, levels: [OFF, "Off Low Half* Full"] }, SET]);
    // Set back elsewhere, it is on automatic here too.
    await at.is(box());
    expect([shows(), paragraph()]).toEqual([WORDS, DRY]);
    await pick("Heat", "By hand");
    await at.is(box({ names: ["", ""] }));
    expect([shows(), paragraph()]).toEqual([
      { ...LEVELS, levels: NONE },
      `Nothing is plugged into its sockets. ${AIR}`,
    ]);
    expect(at.told).toEqual([]);
  });
});

describe("a level", () => {
  it.each([
    ["Full", 100],
    ["Half", 50],
    ["Low", 25],
    ["Off", 0],
  ])("is set with one tap: %s", async (words, percent) => {
    const at = await rig(box());
    await pick("Heat", "By hand");
    const answer = at.held();
    await pick(SECONDARY, words);
    const pressed = OFF.replace("*", "").replace(words, `${words}*`);
    // Until it is answered that is what is picked, and nothing else can be.
    for (let i = 0; i < 2; i += 1) {
      expect(at.told).toEqual([PUT({ percent: { A: percent } })]);
      expect([shows(), paragraph()]).toEqual([{ ...LEVELS, levels: [pressed, OFF] }, "One moment."]);
      for (const name of ["Heat", SECONDARY, FINDER])
        expect(
          buttons(name).every((it) => it.disabled),
          name,
        ).toBe(true);
      // Nor does another look at the box in the meantime change that.
      await at.is(box({ likely: true }));
    }
    await answer();
    await waitFor(() => expect(paragraph()).toBe(SET));
    expect(shows()).toEqual({ ...LEVELS, levels: [pressed, OFF] });
    expect(
      panel()
        .getAllByRole<HTMLButtonElement>("button")
        .some((it) => it.disabled),
    ).toBe(false);
    expect(at.told).toHaveLength(1);
  });

  it("is what the box reports once it is answered, not what was pressed", async () => {
    const at = await rig(byHand(50, 50));
    at.then.is = byHand(98, 45);
    await pick(SECONDARY, "Full");
    await waitFor(() => expect(shows().levels).toEqual(["Off Low Half 98%*", "Off Low 45%* Full"]));
    expect(paragraph()).toBe(SET);
  });

  it.each([
    [60, 45, "Off Low 60%* Full", "Off Low 45%* Full"],
    [0, 10, "Off* Low Half Full", "Off 10%* Half Full"],
    [75, 100, "Off Low 75%* Full", "Off Low Half Full*"],
    [37, 38, "Off 37%* Half Full", "Off Low 38%* Full"],
    [1, 76, "Off 1%* Half Full", "Off Low Half 76%*"],
    [25, 50, "Off Low* Half Full", "Off Low Half* Full"],
  ])("from elsewhere stands in place of the nearest: %i and %i", async (a, b, first, second) => {
    const at = await rig(byHand(a, b));
    expect([shows(), paragraph()]).toEqual([{ ...LEVELS, levels: [first, second] }, SET]);
    expect(at.told).toEqual([]);
  });

  it("is not sent again where it stands already, but can be taken over from the box's own", async () => {
    const at = await rig(byHand(60, 0));
    await pick(SECONDARY, "60%");
    await later(20);
    expect(at.told).toEqual([]);
    await at.is(box({ levels: [40, 0] }));
    await pick("Heat", "By hand");
    expect(shows().levels).toEqual(["Off Low 40%* Full", OFF]);
    await pick(SECONDARY, "40%");
    await waitFor(() => expect(paragraph()).toBe(SET));
    expect(at.told).toEqual([PUT({ percent: { A: 40 } })]);
  });

  it("can be picked for each of two heaters with the same name", async () => {
    const at = await rig(byHand(0, 0, { names: [SECONDARY, SECONDARY] }));
    await pick("Secondary mirror, B", "Low");
    expect(at.told).toEqual([PUT({ percent: { B: 25 } })]);
  });
});

describe("back to automatic", () => {
  it("is one tap, and the levels are words again", async () => {
    const at = await rig(byHand(60, 0));
    const answer = at.held();
    await pick("Heat", "Automatic");
    expect([choice("Heat"), paragraph()]).toEqual([AUTOMATIC, "One moment."]);
    expect(buttons("Heat").every((it) => it.disabled)).toBe(true);
    await answer();
    await waitFor(() => expect([shows(), paragraph()]).toEqual([WORDS, DRY]));
    expect(panel().getByText(SECONDARY).textContent).toBe("Secondary mirror Off for now");
    expect(at.told).toEqual([PUT({ auto: true })]);
  });

  it("is also there after a level that was set here", async () => {
    const at = await rig(box());
    await pick("Heat", "By hand");
    await pick(FINDER, "Half");
    await waitFor(() => expect(paragraph()).toBe(SET));
    await pick("Heat", "Automatic");
    await waitFor(() => expect([shows(), paragraph()]).toEqual([WORDS, DRY]));
    expect(at.told).toEqual([PUT({ percent: { B: 50 } }), PUT({ auto: true })]);
  });
});

describe("a level that is refused", () => {
  const SIXTY = { ...LEVELS, levels: ["Off Low 60%* Full", "Off Low 60%* Full"] };

  it("is undone on the panel, which says why, until another is pressed", async () => {
    const at = await rig(byHand(60, 60));
    at.refuse.push([HEAT, 502, NO]);
    await pick(SECONDARY, "Full");
    await waitFor(() => expect(panel().getByRole("alert").textContent).toBe(`${NO}.`));
    expect(shows()).toEqual(SIXTY);
    const answer = at.held();
    await pick(SECONDARY, "Full");
    expect(screen.queryByRole("alert")).toBeNull();
    expect([paragraph(), shows().levels[0]]).toEqual(["One moment.", "Off Low Half Full*"]);
    await answer();
    await waitFor(() => expect(paragraph()).toBe(SET));
    expect(shows().levels).toEqual(["Off Low Half Full*", "Off Low 60%* Full"]);
  });

  it.each([
    ["halted", () => tap("Go to M42"), "POST /api/goto"],
    ["going", () => press(stop()!), "POST /api/stop"],
  ] as const)("holds nothing up while it isn't answered, and is said on the page: %s", async (name, go, does) => {
    const at = await rig(byHand(60, 60), name);
    const answer = at.held();
    await pick(SECONDARY, "Full");
    await tap("Done");
    const waits = [...document.querySelectorAll("button")].filter((it) => it.disabled || it.ariaBusy === "true");
    expect(waits.map(plain)).toEqual([]);
    await go();
    await waitFor(() => expect(at.told).toContain(does));
    await answer(NO);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(`Dew heaters: ${NO}.`));
  });
});

it("is in the tour of the page", () => {
  const tour = readFileSync(`${import.meta.dirname}/../../../../../docs/console-tour.md`, "utf8");
  const dots = tour.split(/^## /m).find((part) => part.startsWith("Behind the dots"));
  expect(dots!.replace(/\s+/g, " ")).toMatch(
    /\*\*By hand\*\*[^*]*\*\*Off\*\*, \*\*Low\*\*, \*\*Half\*\* and \*\*Full\*\*/,
  );
  expect(dots!.replace(/\s+/g, " ")).toContain("A level set by hand may be gone after the box has lost its 12 V");
});
