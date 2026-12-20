// US1's oracles are spec 079's fixtures (077's view, as its code serves it), the literal
// words of its scenarios and the requests it names; comparisons are exact.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { READY, V_STACKING } from "../test/imageViews";
import { PLAN_ONE, PLAN_READY, PLAN_RUNNING, V_PLAN_STACKING } from "../test/planViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

type Rig = ReturnType<typeof imagePlan>;
const PLAN = "/api/imaging/plan";
const description = (button: HTMLElement) => document.getElementById(button.getAttribute("aria-describedby")!)!;
const planRow = () => screen.findByRole("button", { name: "Imaging plan" });
const region = () => screen.getByRole("region", { name: "Imaging plan" });
const remove = (name: string) => within(region()).getByRole<HTMLButtonElement>("button", { name: `Remove ${name}` });
const sent = (rig: Rig, method: string) =>
  rig.fetch.mock.calls.filter(([url, init]) => String(url) === PLAN && (init?.method ?? "GET") === method);
const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
/** The first read was answered, and the page had its turn to show it. */
async function answered(rig: Rig) {
  await waitFor(() => expect(sent(rig, "GET")).toHaveLength(1));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}
async function opened(rig: Rig) {
  fireEvent.click(await planRow());
  expect(sent(rig, "PUT")).toHaveLength(0);
}

describe("the row", () => {
  it("US1-S1: no plan is one closed row after Imaging run and before Imaging frame", async () => {
    imagePlan(null);
    const row = await planRow();
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(description(row).textContent).toBe("no targets");
    expect(follows(screen.getByRole("region", { name: "Imaging run" }), row)).toBe(true);
    expect(follows(row, screen.getByRole("region", { name: "Imaging frame" }))).toBe(true);
    expect(screen.queryByRole("region", { name: "Imaging plan" })).toBeNull();
  });

  it("US1-S2: a console that runs no imaging plan shows no plan at all", async () => {
    const rig = imagePlan({ error: "this console runs no imaging plan" }, { planStatus: 409 });
    await screen.findByRole("region", { name: "Imaging run" });
    await answered(rig);
    expect(screen.queryByRole("button", { name: "Imaging plan" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Imaging plan" })).toBeNull();
  });

  it("US1-S3: an imaging view answered on the plan's route is no plan", async () => {
    imagePlan(READY);
    expect(description(await planRow()).textContent).toBe("no targets");
  });
});

describe("the table", () => {
  it("US1-S4: opens three targets with their shares and what each keeps", async () => {
    const rig = imagePlan(PLAN_READY);
    const row = await planRow();
    expect(description(row).textContent).toBe("3 targets · ready");
    await opened(rig);
    const table = within(within(region()).getByRole("table", { name: "Targets" }));
    expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Target", "Share", "Keeps"]);
    const rows = table.getAllByRole("row").slice(1);
    expect(
      rows.map((item) =>
        within(item)
          .getAllByRole("cell")
          .slice(0, 3)
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ["M45", "1 h", "every sub"],
      ["M42", "until it sets", "stack only"],
      ["NGC 752", "200 subs", "every sub"],
    ]);
    expect(rows.map((item) => within(item).getByRole("button").getAttribute("aria-label"))).toEqual([
      "Remove M45",
      "Remove M42",
      "Remove NGC 752",
    ]);
  });

  it("US1-S5: Remove sends the list without the pressed target", async () => {
    const rig = imagePlan(PLAN_READY);
    await opened(rig);
    fireEvent.click(remove("M42"));
    await waitFor(() => expect(sent(rig, "PUT")).toHaveLength(1));
    expect(sent(rig, "PUT")[0]![1]!.body).toBe(
      '{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"NGC 752","subs":200,"keep_subs":true}]}',
    );
  });

  it("US1-S6: removing the last target sends an empty list and the plan reads no targets", async () => {
    const rig = imagePlan(PLAN_ONE, { answers: { "PUT /api/imaging/plan": { body: null } } });
    await opened(rig);
    fireEvent.click(remove("M45"));
    await waitFor(() => expect(within(region()).queryByRole("table", { name: "Targets" })).toBeNull());
    expect(sent(rig, "PUT")).toHaveLength(1);
    expect(sent(rig, "PUT")[0]![1]!.body).toBe('{"items":[]}');
    expect(description(screen.getByRole("button", { name: "Imaging plan" })).textContent).toBe("no targets");
  });

  it("US1-S7: other Removes wait for a write in flight, and a refusal is an alert", async () => {
    const rig = imagePlan(PLAN_READY, { held: "PUT /api/imaging/plan" });
    await opened(rig);
    fireEvent.click(remove("M45"));
    await waitFor(() => expect(remove("M42").disabled).toBe(true));
    expect(remove("NGC 752").disabled).toBe(true);
    await act(async () => rig.release());
    await waitFor(() => expect(remove("M42").disabled).toBe(false));
    expect(remove("NGC 752").disabled).toBe(false);

    cleanup();
    const refused = imagePlan(PLAN_READY, {
      answers: {
        "PUT /api/imaging/plan": { status: 409, body: { error: "an imaging plan is running: stop it first" } },
      },
    });
    await opened(refused);
    fireEvent.click(remove("M45"));
    expect((await within(region()).findByRole("alert")).textContent).toBe("an imaging plan is running: stop it first");
  });
});

describe("while a run or a plan is going", () => {
  it("US1-S8: an active plan shows its region under a heading and no row", async () => {
    imagePlan(PLAN_RUNNING, { view: V_PLAN_STACKING });
    const plan = within(await screen.findByRole("region", { name: "Imaging plan" }));
    expect(screen.queryByRole("button", { name: "Imaging plan" })).toBeNull();
    expect(plan.getByRole("heading", { level: 2, name: "Imaging plan" })).toBeTruthy();
    expect(plan.queryByRole("table", { name: "Targets" })).toBeNull();
  });

  it("US1-S9: a run the page started, with no plan, hides the block", async () => {
    const rig = imagePlan(null, { view: V_STACKING });
    await screen.findByRole("region", { name: "Imaging run" });
    await answered(rig);
    expect(screen.queryByRole("button", { name: "Imaging plan" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Imaging plan" })).toBeNull();
  });
});
