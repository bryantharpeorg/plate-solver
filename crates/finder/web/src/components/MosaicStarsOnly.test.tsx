// 098 US1's oracles are its scenarios' literal names, words and request body; comparisons are exact.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { PLAN_MOSAIC } from "../test/mosaicViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

const region = () => within(screen.getByRole("region", { name: "Imaging plan" }));
const field = (name: string) => region().getByRole<HTMLInputElement>("spinbutton", { name });
const button = (name: string) => region().getByRole<HTMLButtonElement>("button", { name });
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const panels = () => within(region().getByRole("group", { name: "Panels" })).getAllByRole("button");
const press = (number: number, times: number) => {
  for (let time = 0; time < times; time++) fireEvent.click(panels()[number - 1]!);
};
/** Opens the row and gives the form a 3 by 3 mosaic. */
async function threeByThree() {
  fireEvent.click(await screen.findByRole("button", { name: "Imaging plan" }));
  await screen.findByRole("textbox", { name: "Target" });
  fireEvent.click(button("Mosaic"));
  type(field("Columns"), "3");
  type(field("Rows"), "3");
}

describe("a mosaic panel for stars only", () => {
  it("US1-S7: a press goes from full to half to stars only to left out and round again", async () => {
    imagePlan(null);
    await threeByThree();
    const seen = [1, 2, 3, 4].map(() => {
      press(7, 1);
      const cell = panels()[6]!;
      return { name: cell.getAttribute("aria-label"), text: cell.textContent, look: cell.className };
    });
    expect(seen.map((cell) => cell.name)).toEqual([
      "Panel 7: half the share",
      "Panel 7: stars only",
      "Panel 7: left out",
      "Panel 7: full share",
    ]);
    expect(seen.map((cell) => cell.text)).toEqual(["7half", "7stars", "7out", "7full"]);
    expect(new Set(seen.map((cell) => cell.look)).size).toBe(4);
    expect(
      region().getByText(
        "North is up and east is left. Each panel gets the share below. Press one for half of it, again for a quarter, mainly for its stars, and again to leave it out, which can leave a gap, mostly at a corner.",
      ),
    ).toBeTruthy();
  });

  it("US1-S8: Add sends the stars only panels between the half and the left out ones", async () => {
    const rig = imagePlan(null, { answers: { "PUT /api/imaging/plan": { body: PLAN_MOSAIC } } });
    await threeByThree();
    const target = region().getByRole<HTMLInputElement>("textbox", { name: "Target" });
    type(target, "M42");
    press(3, 1);
    press(7, 2);
    press(9, 3);
    type(field("Minutes"), "20");
    fireEvent.click(region().getByRole("checkbox", { name: "Keep every sub" }));
    fireEvent.click(button("Add target"));
    await waitFor(() => expect(target.value).toBe(""));
    const sent = rig.fetch.mock.calls.filter(
      ([url, init]) => String(url) === "/api/imaging/plan" && init?.method === "PUT",
    );
    expect(sent.map(([, init]) => init!.body)).toEqual([
      '{"items":[{"target":"M42","mosaic":{"columns":3,"rows":3,"half":[3],"stars_only":[7],"leave_out":[9]},"duration_s":1200,"keep_subs":false}]}',
    ]);
  });
});
