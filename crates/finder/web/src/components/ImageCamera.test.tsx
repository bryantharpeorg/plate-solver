// US2's oracles are 031's camera words and FOCUSED's state line; comparisons are exact.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { FOCUSED } from "../test/imageViews";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function description(button: HTMLElement) {
  return document.getElementById(button.getAttribute("aria-describedby")!)!;
}

describe("Camera & settings", () => {
  it("US2-S1: opens from the list's last row and makes way for Focus", async () => {
    image(FOCUSED);
    const tools = within(await screen.findByRole("list", { name: "Image tools" }));
    const item = tools.getAllByRole("listitem").at(-1)!;
    const camera = within(item).getByRole("button", { name: "Camera & settings" });
    expect(description(camera).textContent).toBe("simulated imaging camera · 20.0 °C");
    expect(screen.queryByRole("region", { name: "Camera" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Settings" })).toBeNull();

    fireEvent.click(camera);
    expect(camera.getAttribute("aria-expanded")).toBe("true");
    const cameraRegion = within(item).getByRole("region", { name: "Camera" });
    expect(cameraRegion.textContent).toContain("simulated imaging camera · 1236 × 822 px · 19.12 µm · 16-bit · RGGB");
    const settings = within(item).getByRole("region", { name: "Settings" });
    expect(within(settings).getByRole("button", { name: "Save imaging settings" })).toBeTruthy();

    fireEvent.click(tools.getByRole("button", { name: "Focus", expanded: false }));
    expect(camera.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Camera" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Settings" })).toBeNull();
    const focus = tools.getByRole("button", { name: "Focus", expanded: true });
    expect(within(focus.closest("li")!).getByRole("region", { name: "Focus" })).toBeTruthy();
  });
});
