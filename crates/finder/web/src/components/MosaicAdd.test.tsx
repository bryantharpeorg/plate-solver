// 095 US4's oracles are its scenarios' literal words, panel names and request bodies, and the
// fixtures of test/mosaicViews.ts; comparisons are exact.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { PLAN_MOSAIC, PLAN_MOSAIC_ENDED } from "../test/mosaicViews";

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
const pressed = (group: string) =>
  within(region().getByRole("group", { name: group }))
    .getAllByRole("button")
    .map((item) => [item.textContent, item.getAttribute("aria-pressed")]);
const panels = () => within(region().getByRole("group", { name: "Panels" })).getAllByRole("button");
const names = () => panels().map((item) => item.getAttribute("aria-label"));
const full = (number: number) => `Panel ${number}: full share`;
const press = (number: number) => fireEvent.click(panels()[number - 1]!);
const grid = (columns: string, rows: string) => {
  type(field("Columns"), columns);
  type(field("Rows"), rows);
};
/** Opens the row and waits for the form. */
async function opened() {
  fireEvent.click(await screen.findByRole("button", { name: "Imaging plan" }));
  await screen.findByRole("textbox", { name: "Target" });
}

describe("the Add form's Mosaic", () => {
  it("US4-S1: opens on One frame; Mosaic brings two by two panels and takes Until it sets away", async () => {
    imagePlan(null);
    await opened();
    expect(pressed("Frames")).toEqual([
      ["One frame", "true"],
      ["Mosaic", "false"],
    ]);
    expect(region().queryByRole("spinbutton", { name: "Columns" })).toBeNull();
    expect(region().queryByRole("spinbutton", { name: "Rows" })).toBeNull();
    expect(region().queryByRole("group", { name: "Panels" })).toBeNull();

    fireEvent.click(button("Until it sets"));
    fireEvent.click(button("Mosaic"));
    expect(pressed("Frames")).toEqual([
      ["One frame", "false"],
      ["Mosaic", "true"],
    ]);
    expect(field("Columns").value).toBe("2");
    expect(field("Rows").value).toBe("2");
    expect(names()).toEqual([1, 2, 3, 4].map(full));
    expect(pressed("Share")).toEqual([
      ["Time", "true"],
      ["Subs", "false"],
    ]);
    expect(field("Minutes").value).toBe("");

    fireEvent.click(button("One frame"));
    expect(region().queryByRole("group", { name: "Panels" })).toBeNull();
    expect(region().queryByRole("spinbutton", { name: "Columns" })).toBeNull();
    expect(button("Until it sets")).toBeTruthy();
  });

  it("US4-S2: a press takes a panel from full to half to stars only to left out and round again", async () => {
    imagePlan(null);
    await opened();
    fireEvent.click(button("Mosaic"));
    grid("3", "3");
    press(3);
    press(7);
    press(7);
    press(7);
    expect(names()).toEqual([
      full(1),
      full(2),
      "Panel 3: half the share",
      full(4),
      full(5),
      full(6),
      "Panel 7: left out",
      full(8),
      full(9),
    ]);
    press(7);
    expect(names()[6]).toBe(full(7));
  });

  it("FR-008: changing the columns or rows makes every panel full", async () => {
    imagePlan(null);
    await opened();
    fireEvent.click(button("Mosaic"));
    press(1);
    type(field("Columns"), "3");
    expect(names()).toEqual([1, 2, 3, 4, 5, 6].map(full));
    press(2);
    press(2);
    type(field("Rows"), "3");
    expect(names()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(full));
  });

  it("US4-S3: Add sends one mosaic item with its half and left out panels and no step", async () => {
    const rig = imagePlan(null, { answers: { "PUT /api/imaging/plan": { body: PLAN_MOSAIC } } });
    await opened();
    type(target(), "M42");
    fireEvent.click(button("Mosaic"));
    grid("3", "3");
    press(3);
    press(7);
    press(7);
    press(7);
    type(field("Minutes"), "20");
    fireEvent.click(keep());
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(target().value).toBe(""));
    expect(sent(rig)).toHaveLength(1);
    expect(body(rig, 0)).toBe(
      '{"items":[{"target":"M42","mosaic":{"columns":3,"rows":3,"half":[3],"leave_out":[7]},"duration_s":1200,"keep_subs":false}]}',
    );
  });

  it("FR-008: a grid the form cannot draw is told in words and nothing is sent", async () => {
    const rig = imagePlan(null);
    await opened();
    type(target(), "M42");
    fireEvent.click(button("Mosaic"));
    type(field("Minutes"), "20");
    for (const [columns, rows] of [
      ["1", "1"],
      ["0", "2"],
      ["2.5", "2"],
      ["21", "1"],
      ["", "2"],
    ] as const) {
      grid(columns, rows);
      fireEvent.click(button("Add target"));
      expect(region().getByRole("alert").textContent).toBe(
        "A mosaic takes columns and rows from 1 to 20, and at least 2 panels.",
      );
    }
    expect(sent(rig)).toHaveLength(0);
  });

  it("US4-S5: the unknown frame size is told in the page's words and the form keeps what was typed", async () => {
    const rig = imagePlan(null, {
      answers: {
        "PUT /api/imaging/plan": {
          status: 400,
          body: { error: "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin" },
        },
      },
    });
    await opened();
    type(target(), "M42");
    fireEvent.click(button("Mosaic"));
    grid("2", "1");
    press(2);
    type(field("Minutes"), "20");
    fireEvent.click(button("Add target"));
    expect((await region().findByRole("alert")).textContent).toBe(
      "Take and solve one imaging frame first: the panels are spaced by its size.",
    );
    expect(sent(rig)).toHaveLength(1);
    expect(target().value).toBe("M42");
    expect(button("Mosaic").getAttribute("aria-pressed")).toBe("true");
    expect(field("Columns").value).toBe("2");
    expect(field("Rows").value).toBe("1");
    expect(names()).toEqual([full(1), "Panel 2: half the share"]);
    expect(field("Minutes").value).toBe("20");
  });
});

describe("a mosaic in the list", () => {
  const REQUEST =
    '{"duration_s":1200,"keep_subs":false,"mosaic":{"columns":3,"leave_out":[7],"rows":3,"step_arcmin":19},"target":"M42"}';

  it("US4-S4: is one row saying what it covers, and goes back as its request", async () => {
    const rig = imagePlan(PLAN_MOSAIC);
    const row = await screen.findByRole("button", { name: "Imaging plan" });
    await waitFor(() =>
      expect(document.getElementById(row.getAttribute("aria-describedby")!)!.textContent).toBe("2 targets · ready"),
    );
    await opened();
    const rows = within(region().getByRole("table", { name: "Targets" }))
      .getAllByRole("row")
      .slice(1);
    expect(rows).toHaveLength(2);
    const cells = within(rows[1]!).getAllByRole("cell");
    expect([...cells[0]!.children].map((line) => line.textContent)).toEqual([
      "M42 mosaic, 3 × 3",
      "8 panels cover 57′ × 57′",
    ]);
    expect(cells[1]!.textContent).toBe("20 min a panel");
    expect(cells[2]!.textContent).toBe("stack only");
    expect(button("Remove M42 mosaic, 3 × 3")).toBeTruthy();

    fireEvent.click(button("Remove M45"));
    await waitFor(() => expect(sent(rig)).toHaveLength(1));
    expect(body(rig, 0)).toBe(`{"items":[${REQUEST}]}`);
  });

  it("FR-008: a target added to the list sends the mosaic back whole before it", async () => {
    const rig = imagePlan(PLAN_MOSAIC);
    await opened();
    type(target(), "M33");
    type(field("Minutes"), "60");
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(sent(rig)).toHaveLength(1));
    expect(body(rig, 0)).toBe(
      `{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},${REQUEST},{"target":"M33","duration_s":3600,"keep_subs":true}]}`,
    );
  });

  it("US4-S7: Plan this list again sends the mosaic back as one item, its request", async () => {
    const rig = imagePlan(PLAN_MOSAIC_ENDED);
    await screen.findByRole("region", { name: "Imaging plan" });
    fireEvent.click(button("Plan this list again"));
    await waitFor(() => expect(sent(rig)).toHaveLength(1));
    expect(body(rig, 0)).toBe(
      '{"items":[{"duration_s":1200,"keep_subs":false,"mosaic":{"columns":3,"rows":3,"step_arcmin":19},"target":"M42"}]}',
    );
  });
});
