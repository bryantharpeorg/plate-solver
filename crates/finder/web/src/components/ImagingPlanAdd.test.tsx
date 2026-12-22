// US4's oracles are spec 079's fixtures and the literal words and request bodies its scenarios
// name (077's request items); comparisons are exact.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { V_PLAN_STACKING, PLAN_ONE, PLAN_READY, PLAN_RUNNING } from "../test/planViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

type Rig = ReturnType<typeof imagePlan>;
const PLAN = "/api/imaging/plan";
const region = () => within(screen.getByRole("region", { name: "Imaging plan" }));
const target = () => region().getByRole<HTMLInputElement>("textbox", { name: "Target" });
const field = (name: string) => region().getByRole<HTMLInputElement>("spinbutton", { name });
const button = (name: string) => region().getByRole<HTMLButtonElement>("button", { name });
const keep = () => region().getByRole<HTMLInputElement>("checkbox", { name: "Keep every sub" });
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const sent = (rig: Rig) =>
  rig.fetch.mock.calls.filter(([url, init]) => String(url) === PLAN && (init?.method ?? "GET") === "PUT");
const body = (rig: Rig, index: number) => sent(rig)[index]![1]!.body;
/** Opens the row and waits for the form. */
async function opened() {
  fireEvent.click(await screen.findByRole("button", { name: "Imaging plan" }));
  await screen.findByRole("textbox", { name: "Target" });
}
const alerts = () => region().queryAllByRole("alert");

describe("the Add form", () => {
  it("US4-S1: opens with Time chosen, an empty Minutes and Keep every sub checked", async () => {
    imagePlan(null);
    const row = await screen.findByRole("button", { name: "Imaging plan" });
    fireEvent.click(row);
    expect(screen.getByRole("button", { name: "Imaging plan" }).getAttribute("aria-expanded")).toBe("true");
    expect(target().value).toBe("");
    const share = within(region().getByRole("group", { name: "Share" }));
    const pressed = () =>
      share.getAllByRole("button").map((item) => [item.textContent, item.getAttribute("aria-pressed")]);
    expect(pressed()).toEqual([
      ["Time", "true"],
      ["Until it sets", "false"],
      ["Subs", "false"],
    ]);
    expect(field("Minutes").value).toBe("");
    expect(keep().checked).toBe(true);
    expect(button("Add target")).toBeTruthy();

    fireEvent.click(share.getByRole("button", { name: "Until it sets" }));
    expect(region().queryAllByRole("spinbutton")).toHaveLength(0);
    expect(pressed()[1]).toEqual(["Until it sets", "true"]);

    fireEvent.click(share.getByRole("button", { name: "Subs" }));
    expect(field("Subs").value).toBe("");
    expect(region().queryByRole("spinbutton", { name: "Minutes" })).toBeNull();
    expect(region().getAllByRole("spinbutton")).toHaveLength(1);
  });

  it("US4-S2: Add sends the list with the new target last, then empties Target", async () => {
    const rig = imagePlan(PLAN_READY);
    await opened();
    type(target(), "M33");
    type(field("Minutes"), "90");
    fireEvent.click(keep());
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(target().value).toBe(""));
    expect(sent(rig)).toHaveLength(1);
    expect(body(rig, 0)).toBe(
      '{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M42","until_set":true,"keep_subs":false},{"target":"NGC 752","subs":200,"keep_subs":true},{"target":"M33","duration_s":5400,"keep_subs":false}]}',
    );
  });

  it("US4-S3: a list set from no plan, then added to, keeps the region open", async () => {
    const rig = imagePlan(null, { answers: { "PUT /api/imaging/plan": { body: PLAN_ONE } } });
    await opened();
    type(target(), "M81");
    fireEvent.click(button("Until it sets"));
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(sent(rig)).toHaveLength(1));
    await waitFor(() => expect(target().value).toBe(""));
    expect(body(rig, 0)).toBe('{"items":[{"target":"M81","until_set":true,"keep_subs":true}]}');
    expect(screen.getByRole("region", { name: "Imaging plan" })).toBeTruthy();

    type(target(), "M82");
    fireEvent.click(button("Subs"));
    type(field("Subs"), "150");
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(sent(rig)).toHaveLength(2));
    await waitFor(() => expect(target().value).toBe(""));
    expect(body(rig, 1)).toBe(
      '{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M82","subs":150,"keep_subs":true}]}',
    );
    expect(screen.getByRole("region", { name: "Imaging plan" })).toBeTruthy();
  });

  it("US4-S4: a mistake is told in words and nothing is sent", async () => {
    const rig = imagePlan(PLAN_READY);
    await opened();
    const refused = async (words: string) => {
      fireEvent.click(button("Add target"));
      expect((await region().findAllByRole("alert")).map((item) => item.textContent)).toEqual([words]);
      expect(sent(rig)).toHaveLength(0);
    };
    await refused(
      "Give a target: a catalog id such as M42, a planet's name, or a sky position such as 05h33m -05d03m.",
    );
    type(target(), "M33");
    type(field("Minutes"), "4");
    await refused("Minutes must be from 5 to 720.");
    type(field("Minutes"), "721");
    await refused("Minutes must be from 5 to 720.");
    fireEvent.click(button("Subs"));
    type(field("Subs"), "1.5");
    await refused("Subs must be a whole number from 1 to 100000.");
  });

  it("US4-S5: the console's refusal is an alert and the form stays as typed", async () => {
    const rig = imagePlan(PLAN_READY, {
      answers: { "PUT /api/imaging/plan": { status: 400, body: { error: 'unknown target "M999"' } } },
    });
    await opened();
    type(target(), "M999");
    type(field("Minutes"), "60");
    fireEvent.click(button("Add target"));
    expect((await region().findAllByRole("alert")).map((item) => item.textContent)).toEqual(['unknown target "M999"']);
    expect(sent(rig)).toHaveLength(1);
    expect(target().value).toBe("M999");
    expect(field("Minutes").value).toBe("60");
    const table = within(region().getByRole("table", { name: "Targets" }));
    expect(table.getAllByRole("columnheader")).toHaveLength(3);
    expect(table.getAllByRole("row").slice(1)).toHaveLength(3);
  });

  it("US4-S6: removing the last target leaves the form where it was", async () => {
    const rig = imagePlan(PLAN_ONE, { answers: { "PUT /api/imaging/plan": { body: null } } });
    await opened();
    fireEvent.click(button("Remove M45"));
    await waitFor(() => expect(region().queryByRole("table", { name: "Targets" })).toBeNull());
    expect(sent(rig)).toHaveLength(1);
    expect(target()).toBeTruthy();
    expect(button("Add target")).toBeTruthy();
  });

  it("US4-S7: Add target waits for a write of the block that is out", async () => {
    const rig = imagePlan(PLAN_READY, { held: "PUT /api/imaging/plan" });
    await opened();
    expect(button("Add target").disabled).toBe(false);
    fireEvent.click(button("Remove M45"));
    await waitFor(() => expect(button("Add target").disabled).toBe(true));
    await act(async () => rig.release());
    await waitFor(() => expect(button("Add target").disabled).toBe(false));
  });

  it("US4-S8: an active plan has no Add form", async () => {
    imagePlan(PLAN_RUNNING, { view: V_PLAN_STACKING });
    await screen.findByRole("heading", { level: 2, name: "Imaging plan" });
    expect(region().queryByRole("textbox", { name: "Target" })).toBeNull();
    expect(region().queryByRole("group", { name: "Share" })).toBeNull();
    expect(region().queryByRole("button", { name: "Add target" })).toBeNull();
    expect(alerts()).toHaveLength(0);
  });
});
