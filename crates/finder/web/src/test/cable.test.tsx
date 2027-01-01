// A move that only the cable is against: what the page says, and the button that settles it.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fresh, later, night, open, press, stoppedOnTheWay, tap, type Recorded } from "./page";

fresh();

const ONLY_CABLE = "that would turn the telescope more than once round its cable";
const NO_PATH = "no path keeps clear of the Sun guard, minimum altitude and cable wind";
const SAID = "That would turn it more than once round its cable.";
const FREE = "My cables are free";

const alert = () => screen.queryByRole("alert")?.textContent;
const freeing = () => screen.queryByRole("button", { name: FREE });
const moves = (told: string[]) => told.filter((what) => what === "POST /api/goto");

/** It stands where it was put, nothing held, and the finder is lined up: the eyepiece's arrows take a step. */
const stands = (n: Recorded) => {
  (n.setup["steps"] as { id: string; state: string }[]).find((s) => s.id === "line_up")!.state = "done";
  Object.assign(n.session, { track: {}, target: null, goto: undefined, guidance: undefined });
};

/** A GoTo that the console turns down with these words. */
async function refusedMove(words: string) {
  const at = await open(stoppedOnTheWay());
  at.refuse.push(["/api/goto", 409, words]);
  await tap("Carry on to M42");
  await waitFor(() => expect(alert()).toBeDefined());
  return at;
}

describe("a move that only the cable is against", () => {
  it("says so, and one press calls the cables free without sending the move again", async () => {
    const at = await refusedMove(ONLY_CABLE);
    expect(alert()).toBe(SAID);
    await tap(FREE);
    await waitFor(() => expect(at.told).toContain("POST /api/goto/cable-free"));
    await later(1500);
    expect(at.told.filter((what) => what === "POST /api/goto/cable-free")).toHaveLength(1);
    expect(moves(at.told)).toHaveLength(1);
    expect([alert(), freeing()]).toEqual([undefined, null]);
  });

  it("reads as it always did where something else is against it, with no such button", async () => {
    await refusedMove(NO_PATH);
    expect(alert()).toBe("That would twist its cable or pass too near the Sun. Turn it back round by hand first.");
    expect(freeing()).toBeNull();
  });

  it("says the same of a small step at the eyepiece, with the button", async () => {
    const at = await open(night("swung", stands));
    await tap("Look");
    at.refuse.push(["/api/mount/nudge", 409, ONLY_CABLE]);
    await tap("Move up");
    await waitFor(() => expect(alert()).toBe(SAID));
    await tap(FREE);
    await waitFor(() => expect(at.told).toContain("POST /api/goto/cable-free"));
    expect(at.told.filter((what) => what.startsWith("POST /api/mount/nudge"))).toHaveLength(1);
  });

  it("offers the button on the Mount's own sheet, where a swing is asked for", async () => {
    const at = await open(night("focused"));
    await tap(/^More/);
    await tap(/^Mount/);
    const sheet = () => within(screen.getByRole("dialog"));
    await press(sheet().getByRole("button", { name: /^Sharpen GoTo/ }));
    at.refuse.push(["/api/model/second-sync", 409, ONLY_CABLE]);
    await tap("Swing");
    await waitFor(() => expect(sheet().queryByRole("alert")?.textContent).toBe(SAID));
    await press(sheet().getByRole("button", { name: FREE }));
    await waitFor(() => expect(at.told).toContain("POST /api/goto/cable-free"));
    expect(at.told.filter((what) => what === "POST /api/model/second-sync")).toHaveLength(1);
  });
});
