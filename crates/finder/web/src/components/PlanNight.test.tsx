// US2's oracles are spec 079's fixtures (077's view, as its code serves it), the literal words
// of its scenarios, the requests they name and the design notes' own words; comparisons are exact.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { readWebFile } from "../test/files";
import { NGC, PLAN_ONE, PLAN_READY, PLAN_RUNNING, V_PLAN_STACKING } from "../test/planViews";
import {
  PLAN_ENDED,
  PLAN_FULL,
  PLAN_NO_FREE,
  PLAN_NO_NEED,
  PLAN_OVER,
  SETUP_OPEN,
  SETUP_UNSET,
} from "../test/planNightViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

type Rig = ReturnType<typeof imagePlan>;
const SETUP = "/api/setup";
const START = "/api/imaging/plan/start";
const PLAN = "/api/imaging/plan";
const REST = "/api/imaging/plan/rest_at_end";
const region = () => screen.getByRole("region", { name: "Imaging plan" });
const startButton = () => within(region()).getByRole("button", { name: "Start imaging plan" });
const sent = (rig: Rig, method: string, url: string) =>
  rig.fetch.mock.calls.filter(([path, init]) => String(path) === url && (init?.method ?? "GET") === method);
const dates = (parent: Element) => [...parent.querySelectorAll("time")].map((time) => time.getAttribute("datetime"));
/** The rig with the plan read and the region `Imaging plan` open. */
async function opened(plan: unknown, options: Parameters<typeof imagePlan>[1] = {}) {
  const rig = imagePlan(plan, options);
  fireEvent.click(await screen.findByRole("button", { name: "Imaging plan" }));
  region();
  return rig;
}

describe("the night ahead", () => {
  it("US2-S1: lists each expected run by its start and end and how long it lasts", async () => {
    await opened(PLAN_READY);
    const items = within(within(region()).getByRole("list", { name: "The night ahead" })).getAllByRole("listitem");
    expect(items.map(dates)).toEqual([
      ["2026-01-16T02:00:00.000Z", "2026-01-16T03:04:00.000Z"],
      ["2026-01-16T03:04:00.000Z", "2026-01-16T06:28:00.000Z"],
      ["2026-01-16T06:28:00.000Z", "2026-01-16T06:57:00.000Z"],
    ]);
    ["M45 · until its share is done", "M42 · until it sets", "NGC 752 · until it sets"].forEach((end, place) => {
      expect(items[place]!.textContent!.endsWith(end), items[place]!.textContent!).toBe(true);
    });
  });

  it("US2-S2: says when astronomical dawn and sunrise come", async () => {
    await opened(PLAN_READY);
    const line = [...region().querySelectorAll("p")].find((p) => p.textContent!.startsWith("Astronomical dawn at "))!;
    expect(dates(line)).toEqual(["2026-01-16T10:44:06.000Z", "2026-01-16T12:19:31.000Z"]);
    expect([...line.childNodes].map((node) => (node.nodeType === 3 ? node.textContent : node.nodeName))).toEqual([
      "Astronomical dawn at ",
      "TIME",
      "; sunrise at ",
      "TIME",
      ".",
    ]);
  });

  it("US2-S3: names a target that falls short, or none that does", async () => {
    await opened(PLAN_READY);
    expect(within(region()).getByText("NGC 752 falls short: about 25 min of stacking expected.")).toBeTruthy();
    expect(within(region()).queryByText("Every target gets its share.")).toBeNull();

    cleanup();
    await opened(PLAN_ONE);
    expect(within(region()).getByText("Every target gets its share.")).toBeTruthy();

    cleanup();
    await opened({ ...PLAN_READY, items: [PLAN_READY.items[0], PLAN_READY.items[1], { ...NGC, expected_s: 0 }] });
    expect(within(region()).getByText("NGC 752 gets no run tonight.")).toBeTruthy();
    expect(within(region()).queryByText(/falls short/)).toBeNull();
  });

  it("US2-S4: says what the night needs against what the disk has free", async () => {
    await opened(PLAN_READY);
    expect(within(region()).getByRole("status").textContent).toBe("The night needs about 22.0 GB; 950.3 GB is free.");

    cleanup();
    await opened(PLAN_FULL);
    expect(within(region()).getByRole("alert").textContent).toBe(
      "The night needs about 22.0 GB, but only 12.0 GB is free.",
    );

    cleanup();
    await opened(PLAN_NO_FREE);
    expect(within(region()).getByRole("status").textContent).toBe(
      "The night needs about 22.0 GB; free space is unknown.",
    );

    cleanup();
    await opened(PLAN_NO_NEED);
    expect(within(region()).queryByText(/^The night needs/)).toBeNull();
  });

  it("US2-S5: a refused night shows the console's words as an alert and no night", async () => {
    await opened(PLAN_OVER);
    expect(within(region()).getByRole("alert").textContent).toBe("the night is over: astronomical dawn has passed");
    expect(within(region()).queryByRole("list", { name: "The night ahead" })).toBeNull();
    expect(within(region()).queryByText(/^The night needs/)).toBeNull();
  });
});

describe("Start imaging plan", () => {
  it("US2-S6: with no kind to ask about, one start follows one read of the setup", async () => {
    const rig = await opened(PLAN_READY, { setup: SETUP_UNSET });
    fireEvent.click(startButton());
    await waitFor(() => expect(sent(rig, "POST", START)).toHaveLength(1));
    expect(sent(rig, "POST", START)[0]![1]!.body).toBe("{}");
    expect(sent(rig, "GET", SETUP)).toHaveLength(1);
    const order = rig.fetch.mock.calls.map(([path, init]) => `${init?.method ?? "GET"} ${String(path)}`);
    expect(order.indexOf(`GET ${SETUP}`)).toBeLessThan(order.indexOf(`POST ${START}`));
  });

  it("US2-S7: steps not done are asked about, once, and Not now sends nothing", async () => {
    const rig = await opened(PLAN_READY, { setup: SETUP_OPEN });
    fireEvent.click(startButton());
    const group = within(await within(region()).findByRole("group", { name: "Not done on Start" }));
    expect(
      group.getByText(
        "Not done on Start: Focus the imaging camera, Darks & flats. Start the imaging plan anyway? Its runs will not ask again.",
      ),
    ).toBeTruthy();
    expect(group.getAllByRole("button").map((button) => button.textContent)).toEqual(["Start anyway", "Not now"]);
    expect(sent(rig, "POST", START)).toHaveLength(0);

    fireEvent.click(group.getByRole("button", { name: "Start anyway" }));
    await waitFor(() => expect(sent(rig, "POST", START)).toHaveLength(1));
    expect(sent(rig, "POST", START)[0]![1]!.body).toBe("{}");

    cleanup();
    const second = await opened(PLAN_READY, { setup: SETUP_OPEN });
    fireEvent.click(startButton());
    fireEvent.click(await within(region()).findByRole("button", { name: "Not now" }));
    expect(within(region()).queryByRole("group", { name: "Not done on Start" })).toBeNull();
    await waitFor(() => expect(sent(second, "GET", SETUP)).toHaveLength(1));
    expect(sent(second, "POST", START)).toHaveLength(0);
  });

  it("US2-S8: a refusal shows the console's words as an alert", async () => {
    await opened(PLAN_READY, {
      answers: { [`POST ${START}`]: { status: 409, body: { error: "an imaging run is running: stop it first" } } },
    });
    fireEvent.click(startButton());
    expect((await within(region()).findByRole("alert")).textContent).toBe("an imaging run is running: stop it first");
  });
});

describe("an ended plan and a running one", () => {
  it("US2-S9: an ended plan offers Plan this list again, and a running one offers neither button", async () => {
    const rig = imagePlan(PLAN_ENDED);
    await screen.findByRole("region", { name: "Imaging plan" });
    const again = within(region()).getByRole("button", { name: "Plan this list again" });
    expect(within(region()).queryByRole("button", { name: "Start imaging plan" })).toBeNull();
    expect(within(region()).queryByRole("list", { name: "The night ahead" })).toBeNull();
    expect(within(region()).queryByRole("checkbox", { name: "Rest the telescope when the plan ends" })).toBeNull();
    fireEvent.click(again);
    await waitFor(() => expect(sent(rig, "PUT", PLAN)).toHaveLength(1));
    expect(sent(rig, "PUT", PLAN)[0]![1]!.body).toBe(
      '{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M42","until_set":true,"keep_subs":false},{"target":"NGC 752","subs":200,"keep_subs":true}]}',
    );

    cleanup();
    imagePlan(PLAN_RUNNING, { view: V_PLAN_STACKING });
    await screen.findByRole("region", { name: "Imaging plan" });
    expect(within(region()).queryByRole("button", { name: "Start imaging plan" })).toBeNull();
    expect(within(region()).queryByRole("button", { name: "Plan this list again" })).toBeNull();
  });
});

describe("the rest choice", () => {
  it("US2-S12: comes before Start imaging plan, sends the other value and explains a cleared choice", async () => {
    const rig = await opened(PLAN_READY);
    const box = () =>
      within(region()).getByRole<HTMLInputElement>("checkbox", { name: "Rest the telescope when the plan ends" });
    expect(box().checked).toBe(true);
    expect(Boolean(box().compareDocumentPosition(startButton()) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(within(region()).queryByText(/cap the tube before sunrise/)).toBeNull();
    fireEvent.click(box());
    await waitFor(() => expect(sent(rig, "PUT", REST)).toHaveLength(1));
    expect(sent(rig, "PUT", REST)[0]![1]!.body).toBe('{"rest_at_end":false}');

    cleanup();
    const cleared = await opened({ ...PLAN_READY, rest_at_end: false });
    expect(box().checked).toBe(false);
    expect(
      within(region()).getByText(
        "At the plan's end the telescope stays where it points, with Track off: cap the tube before sunrise.",
      ),
    ).toBeTruthy();
    fireEvent.click(box());
    await waitFor(() => expect(sent(cleared, "PUT", REST)).toHaveLength(1));
    expect(sent(cleared, "PUT", REST)[0]![1]!.body).toBe('{"rest_at_end":true}');
  });
});

describe("the design notes", () => {
  const words = (text: string) => text.split(/\s+/).join(" ");
  const section = (design: string, heading: string) => {
    const lines = design.split("\n");
    const start = lines.indexOf(heading);
    const end = lines.findIndex((line, place) => place > start && line.startsWith("### "));
    return words(lines.slice(start, end < 0 ? undefined : end).join("\n"));
  };

  it("US2-S11: DESIGN.md describes the whole block and the design file holds it once", () => {
    const design = readWebFile("../../../DESIGN.md");
    const lines = design.split("\n");
    expect(lines.filter((line) => line === "### Imaging plan — built")).toHaveLength(1);
    expect(lines.indexOf("### Imaging plan — built")).toBeGreaterThan(lines.indexOf("### Imaging run — built"));
    const built = section(design, "### Imaging plan — built");
    for (const text of [
      "one closed row after Imaging run",
      "the table Targets",
      "The night ahead",
      "Rest the telescope when the plan ends",
      "Start imaging plan",
      "Plan this list again",
      "Not done on Start",
      "the table Progress",
      "Stop imaging plan",
      "Still rest the telescope?",
      "cap the tube before sunrise",
      "Started by the imaging plan",
    ]) {
      expect(built, text).toContain(text);
    }
    const page = section(design, "### Imaging page — built");
    for (const text of ["Imaging run, Imaging plan, Imaging frame", "before the Imaging run block"]) {
      expect(page, text).toContain(text);
    }

    const file = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string; kind: string; refersTo: string }[];
    };
    const entries = file.components.filter((entry) => entry.name === "Imaging plan");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ kind: "custom", refersTo: "button" });
  });
});
