// US4's oracles are spec 070's literal words: the heading, the Track line and the
// fixture names, not ImageHeader's own constants.
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { PAIRED, READY, UNTARGETED, V_CENTRING } from "../test/imageViews";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const firstRead = () => screen.findByRole("region", { name: "Imaging run" });
const targetRegion = (name: string) => screen.getByRole("region", { name });

describe("Image's target", () => {
  it("US4-S1: names the session target and holds Track on it after the header", async () => {
    image(READY, { session: PAIRED });
    await firstRead();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1, name: "Imaging" })).toBeTruthy();
    expect(within(main).getByRole("link", { name: "Back to console" })).toBeTruthy();
    const target = within(main).getByRole("region", { name: "Target M42" });
    expect(within(target).getByRole("heading", { level: 2, name: "M42 · Great Orion Nebula" })).toBeTruthy();
    const track = within(target).getByRole("region", { name: "Track" });
    expect(within(track).getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("true");
    expect(within(track).getByRole("status").textContent).toBe("Tracking M42");
    expect(within(track).queryByText("Tracking error (RMS, last minute)")).toBeNull();
    const header = main.querySelector("header")!;
    expect(header.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const run = within(main).getByRole("region", { name: "Imaging run" });
    expect(target.compareDocumentPosition(run) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("US4-S2: names the run's target while a run is held", async () => {
    image(V_CENTRING, { session: UNTARGETED });
    await firstRead();
    const target = targetRegion("Target M42");
    expect(within(target).getByRole("heading", { level: 2, name: "M42 · imaging run" })).toBeTruthy();
  });

  it("US4-S3: says No target without one, with Track only while a session is given", async () => {
    const first = image(READY, { session: UNTARGETED });
    await firstRead();
    let target = targetRegion("No target");
    expect(within(target).getByRole("heading", { level: 2, name: "No target" })).toBeTruthy();
    expect(within(target).getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("false");
    first.unmount();

    image(READY);
    await firstRead();
    target = targetRegion("No target");
    expect(within(target).getByRole("heading", { level: 2, name: "No target" })).toBeTruthy();
    expect(within(target).queryByRole("switch", { name: "Track" })).toBeNull();
  });
});
