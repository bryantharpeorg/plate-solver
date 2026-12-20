// US3's oracles are spec 079's fixtures (077's view, as its code serves it), the literal words
// of its scenarios and the requests it names; comparisons are exact, times by their `dateTime`.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { DONE, FOCUSED, PAIRED, READY, V_STACKED } from "../test/imageViews";
import { PLAN_RUNNING, V_PLAN_STACKING } from "../test/planViews";
import {
  PLAN_CAP,
  PLAN_DONE,
  PLAN_INTERRUPTED,
  PLAN_NO_CURRENT,
  PLAN_PAUSED,
  PLAN_RESTARTED,
  PLAN_RESTING,
  PLAN_SOUTH,
  PLAN_WAITING,
  V_PLAN_ENDED,
  V_PLAN_PAUSED,
  V_UNFINISHED,
} from "../test/planRunViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

type Rig = ReturnType<typeof imagePlan>;
const region = () => screen.findByRole("region", { name: "Imaging plan" });
const inRegion = async () => within(await region());
const sent = (rig: Rig, method: string, path = "/api/imaging/plan/stop") =>
  rig.fetch.mock.calls.filter(([url, init]) => String(url) === path && (init?.method ?? "GET") === method);
const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const stop = async () => fireEvent.click((await inRegion()).getByRole("button", { name: "Stop imaging plan" }));
const times = (element: HTMLElement) =>
  [...element.querySelectorAll("time")].map((time) => time.getAttribute("datetime"));
const rows = (table: HTMLElement) =>
  within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell"));
const alerts = (plan: ReturnType<typeof within>) => plan.getAllByRole("listitem");
const occurrences = (element: HTMLElement, text: string) => element.textContent!.split(text).length - 1;
const CAP = "Cap the tube before sunrise.";

describe("the state line and the table", () => {
  it("US3-S1: a running plan says what it images, its progress and which target is current", async () => {
    imagePlan(PLAN_RUNNING, { view: V_PLAN_STACKING });
    const plan = await inRegion();
    const status = plan.getByRole("status");
    expect(status.textContent!.startsWith("Imaging M42, target 2 of 3. Until ")).toBe(true);
    expect(times(status)).toEqual(["2026-01-16T06:28:00.000Z"]);

    const table = plan.getByRole("table", { name: "Progress" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Target", "Stacked", "Status"]);
    const body = rows(table);
    expect(body).toHaveLength(3);
    expect(body.map(([, stacked, state]) => [stacked!.textContent, state!.textContent])).toEqual([
      ["1 h of 1 h", "done"],
      ["30 min", "imaging now"],
      ["0 of 200", ""],
    ]);
    for (const [index, [name, share]] of [
      ["M45", "1 h"],
      ["M42", "until it sets"],
      ["NGC 752", "200 subs"],
    ].entries()) {
      const cell = within(body[index]![0]!);
      expect(cell.getByText(name!)).toBeTruthy();
      expect(cell.getByText(share!)).toBeTruthy();
    }
    expect(
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.getAttribute("aria-current")),
    ).toEqual([null, "true", null]);
    expect(follows(await region(), screen.getByRole("region", { name: "Imaging run" }))).toBe(true);
  });

  it("US3-S2: a waiting plan says which target can start when, and a plan between targets says it waits", async () => {
    imagePlan(PLAN_WAITING);
    const plan = await inRegion();
    const status = plan.getByRole("status");
    expect(times(status)).toEqual(["2026-01-16T06:30:00.000Z"]);
    expect(status.textContent).toBe(`Waiting: NGC 752 can start at ${status.querySelector("time")!.textContent}.`);
    const table = plan.getByRole("table", { name: "Progress" });
    const [, second] = rows(table);
    expect([second![1]!.textContent, second![2]!.textContent]).toEqual(["3 h 20 min", "1 failed run"]);
    expect(table.querySelectorAll("[aria-current]")).toHaveLength(0);

    cleanup();
    imagePlan(PLAN_NO_CURRENT);
    expect((await inRegion()).getByRole("status").textContent).toBe("Waiting for the next target.");
  });

  it("US3-S3: a paused plan shows its pause as an alert, and a resting one says it is ending", async () => {
    imagePlan(PLAN_PAUSED);
    const plan = await inRegion();
    expect(plan.getByRole("alert").textContent).toBe(
      "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.",
    );
    const list = within(plan.getByRole("list", { name: "Alerts" }));
    expect(alerts(list)).toHaveLength(1);
    expect(alerts(list)[0]!.textContent!.endsWith("Focus needs you on M42: going on anyway in 5 minutes.")).toBe(true);

    cleanup();
    imagePlan(PLAN_RESTING);
    const resting = await inRegion();
    expect(resting.getByRole("status").textContent).toBe("The imaging plan is ending.");
    expect(resting.queryByRole("button", { name: "Stop imaging plan" })).toBeNull();
  });

  it("US3-S4: an ended plan shows its ending, and its cap warning once", async () => {
    imagePlan(PLAN_DONE);
    const done = await inRegion();
    expect(done.getByRole("status").textContent).toBe(
      "Astronomical dawn: the imaging plan ended. The telescope rests due north at 16°, with the cooler off.",
    );

    cleanup();
    imagePlan(PLAN_CAP);
    const cap = await region();
    expect(within(cap).getByRole("alert").textContent).toBe(
      "Every target has had its share, or none can run again tonight: the imaging plan ended. The rest move failed: the night has no sync yet. Cap the tube before sunrise.",
    );
    expect(occurrences(cap, CAP)).toBe(1);

    cleanup();
    imagePlan(PLAN_INTERRUPTED);
    const interrupted = await region();
    const message =
      "The console restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the tube.";
    expect(within(interrupted).getByRole("alert").textContent).toBe(message);
    expect(occurrences(interrupted, message)).toBe(1);
  });

  it("US3-S5: a plan the console restarted lists its alerts newest first and offers no resume", async () => {
    imagePlan(PLAN_RESTARTED, { view: V_PLAN_STACKING });
    const plan = await inRegion();
    const items = alerts(within(plan.getByRole("list", { name: "Alerts" })));
    expect(items).toHaveLength(2);
    expect(times(items[0]!)).toEqual(["2026-01-16T03:40:00.000Z"]);
    expect(
      within(items[0]!).getByText("The console restarted while the imaging plan ran; it carries on."),
    ).toBeTruthy();
    expect(times(items[1]!)).toEqual(["2026-01-16T03:06:00.000Z"]);
    expect(within(items[1]!).getByText("Focus needs you on M42: going on anyway in 5 minutes.")).toBeTruthy();
    expect(plan.getByRole("status").textContent!.startsWith("Imaging M42, target 2 of 3.")).toBe(true);
    expect(plan.queryAllByRole("button", { name: /^Resume/ })).toHaveLength(0);
  });
});

describe("the stop", () => {
  const BODY = (rig: Rig) => sent(rig, "POST").map(([, init]) => init?.body);

  it("US3-S6: Stop asks whether still to rest only when the plan would, and sends the answer once", async () => {
    const rig = imagePlan(PLAN_RUNNING);
    await stop();
    expect(sent(rig, "POST")).toHaveLength(0);
    const group = within(await screen.findByRole("group", { name: "Stop the imaging plan" }));
    expect(
      group.getByText("Still rest the telescope? It moves due north to 16° and the cooler turns off."),
    ).toBeTruthy();
    for (const name of ["Stop and rest the telescope", "Stop and leave it where it is", "Not now"]) {
      expect(group.getByRole("button", { name })).toBeTruthy();
    }
    fireEvent.click(group.getByRole("button", { name: "Stop and rest the telescope" }));
    await waitFor(() => expect(sent(rig, "POST")).toHaveLength(1));
    expect(BODY(rig)).toEqual(['{"rest":true}']);

    cleanup();
    const leave = imagePlan(PLAN_RUNNING);
    await stop();
    fireEvent.click(await screen.findByRole("button", { name: "Stop and leave it where it is" }));
    await waitFor(() => expect(sent(leave, "POST")).toHaveLength(1));
    expect(BODY(leave)).toEqual(['{"rest":false}']);

    cleanup();
    const later = imagePlan(PLAN_RUNNING);
    await stop();
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("group", { name: "Stop the imaging plan" })).toBeNull();
    expect(sent(later, "POST")).toHaveLength(0);

    cleanup();
    const bare = imagePlan({ ...PLAN_RUNNING, rest_at_end: false });
    await stop();
    await waitFor(() => expect(sent(bare, "POST")).toHaveLength(1));
    expect(BODY(bare)).toEqual(['{"rest":false}']);
    expect(screen.queryByRole("group", { name: "Stop the imaging plan" })).toBeNull();
  });

  it("US3-S7: the question says south when the rest points due south", async () => {
    imagePlan(PLAN_SOUTH);
    await stop();
    const group = await screen.findByRole("group", { name: "Stop the imaging plan" });
    expect(group.textContent!.startsWith("Still rest the telescope? It moves due south to 16°")).toBe(true);
  });

  it("US3-S8: a refusal shows the console's words as an alert", async () => {
    imagePlan(PLAN_RUNNING, {
      answers: { "POST /api/imaging/plan/stop": { status: 409, body: { error: "this console runs no imaging plan" } } },
    });
    await stop();
    fireEvent.click(await screen.findByRole("button", { name: "Stop and rest the telescope" }));
    expect((await within(await region()).findByRole("alert")).textContent).toBe("this console runs no imaging plan");
  });
});

describe("the page while a plan is active", () => {
  it("US3-S9: it hides what would end the night by mistake and keeps them once the plan is not active", async () => {
    const view = { ...V_PLAN_ENDED, focus: FOCUSED.focus, calibration: { masters: [] } };
    imagePlan(PLAN_WAITING, { view, session: PAIRED });
    await region();
    await screen.findByRole("region", { name: "Imaging run" });
    const tools = await screen.findByRole("list", { name: "Image tools" });
    await screen.findByRole("button", { name: "Camera & settings" });
    expect(screen.queryByRole("button", { name: "Start imaging run" })).toBeNull();
    expect(screen.queryByText("Track is still on: the top bar's Stop stops the mount.")).toBeNull();
    for (const name of ["Imaging frame", "Preview frames", "Stack"]) {
      expect(screen.queryByRole("region", { name })).toBeNull();
    }
    for (const name of ["Focus", "Centre", "Calibration"]) {
      expect(within(tools).queryByRole("button", { name })).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const more = within(screen.getByRole("region", { name: "More" }));
    for (const name of ["Nudge", "Stack"]) expect(more.queryByRole("region", { name })).toBeNull();
    expect(more.queryByRole("button", { name: "Start stacking" })).toBeNull();

    cleanup();
    imagePlan(PLAN_DONE, { view, session: PAIRED });
    const idle = within(await screen.findByRole("list", { name: "Image tools" }));
    for (const name of ["Focus", "Centre", "Calibration"]) {
      expect(await idle.findByRole("button", { name })).toBeTruthy();
    }
    expect(screen.getByRole("region", { name: "Stack" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(within(screen.getByRole("region", { name: "More" })).getByRole("region", { name: "Nudge" })).toBeTruthy();
  });

  it("US3-S10: a run the plan started says so, offers no stop and keeps the focus pause's buttons", async () => {
    imagePlan(PLAN_RUNNING, { view: V_PLAN_STACKING });
    const run = within(await screen.findByRole("region", { name: "Imaging run" }));
    expect(run.getByText("Started by the imaging plan")).toBeTruthy();
    expect(run.queryByRole("button", { name: "Stop imaging run" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const more = within(screen.getByRole("region", { name: "More" }));
    expect(more.queryByRole("region", { name: "Stack" })).toBeNull();
    expect(more.queryByRole("button", { name: "Stop stacking" })).toBeNull();

    cleanup();
    imagePlan(PLAN_RUNNING, { view: V_PLAN_PAUSED });
    const paused = within(await screen.findByRole("region", { name: "Imaging run" }));
    expect(paused.getByRole("button", { name: "Check focus again" })).toBeTruthy();
    expect(paused.getByRole("button", { name: "Go anyway" })).toBeTruthy();
    expect(paused.queryByRole("button", { name: "Stop imaging run" })).toBeNull();
  });

  it("US3-S11: an ended plan leaves the page as it was, with the run's start and the frame", async () => {
    imagePlan(PLAN_DONE, { view: READY });
    await region();
    expect(await screen.findByRole("button", { name: "Start imaging run" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Imaging frame" })).toBeTruthy();
  });

  it("US3-S12: with no run a plan draws no Imaging run block, only the alert for an unfinished run", async () => {
    imagePlan(PLAN_WAITING, { view: READY });
    await region();
    await screen.findByRole("button", { name: "Camera & settings" });
    expect(screen.queryByRole("region", { name: "Imaging run" })).toBeNull();

    cleanup();
    imagePlan(PLAN_WAITING, { view: V_UNFINISHED });
    expect((await screen.findByText(/^The last imaging run did not finish/)).textContent).toBe(
      "The last imaging run did not finish: the console stopped while it ran. Its subs are in runs/2026-01-16T03-04-00Z-M42/subs.",
    );
    expect(screen.getByRole("alert").textContent).toContain("did not finish");
    expect(screen.queryByRole("button", { name: "Start imaging run" })).toBeNull();
  });
});

describe("the stack picture", () => {
  it("US3-T5: a plan waiting with a stack and no run, or after a run ended, draws the picture once", async () => {
    imagePlan(PLAN_WAITING, { view: V_STACKED });
    await region();
    await screen.findByRole("button", { name: "Camera & settings" });
    expect(screen.getAllByRole("figure", { name: "Stack picture" })).toHaveLength(1);

    cleanup();
    imagePlan(PLAN_WAITING, { view: { ...V_PLAN_ENDED, stack: DONE } });
    await region();
    await screen.findByRole("region", { name: "Imaging run" });
    expect(screen.getAllByRole("figure", { name: "Stack picture" })).toHaveLength(1);
  });
});

describe("the rest choice beside the stop", () => {
  it("US3-S14: the choice comes before the stop, both wait while its request is out, and a cleared choice says so", async () => {
    const rig = imagePlan(PLAN_RUNNING, { held: "PUT /api/imaging/plan/rest_at_end" });
    const plan = await inRegion();
    const box = plan.getByRole<HTMLInputElement>("checkbox", { name: "Rest the telescope when the plan ends" });
    const button = plan.getByRole<HTMLButtonElement>("button", { name: "Stop imaging plan" });
    expect(box.checked).toBe(true);
    expect(follows(box, button)).toBe(true);
    fireEvent.click(box);
    await waitFor(() => expect(sent(rig, "PUT", "/api/imaging/plan/rest_at_end")).toHaveLength(1));
    expect(sent(rig, "PUT", "/api/imaging/plan/rest_at_end")[0]![1]!.body).toBe('{"rest_at_end":false}');
    await waitFor(() => expect(box.disabled).toBe(true));
    expect(button.disabled).toBe(true);
    await act(async () => rig.release());
    await waitFor(() => expect(box.disabled).toBe(false));
    expect(button.disabled).toBe(false);
    expect(sent(rig, "PUT", "/api/imaging/plan/rest_at_end")).toHaveLength(1);

    cleanup();
    imagePlan({ ...PLAN_RUNNING, rest_at_end: false });
    expect(
      (await inRegion()).getByText(
        "At the plan's end the telescope stays where it points, with Track off: cap the tube before sunrise.",
      ),
    ).toBeTruthy();

    cleanup();
    imagePlan(PLAN_RESTING);
    expect((await inRegion()).queryByRole("checkbox", { name: "Rest the telescope when the plan ends" })).toBeNull();
  });
});
