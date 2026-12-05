// Oracles: US8-S1 and US8-S2's words, button names, order and requests.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, observe } from "../test/observe";
import { PUSH, SATURN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S1: GoTo names its target after Track's line, with the push words", async () => {
  const { requests } = observe(aimed(PUSH));
  await settle();
  const region = target();
  const go = within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;
  expect(go.disabled).toBe(false);
  expect(within(region).getByText("or push the tube there")).toBeTruthy();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("false");
  expect(track.compareDocumentPosition(go) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(region).queryByRole("button", { name: "GoTo again" })).toBeNull();
  fireEvent.click(go);
  await settle();
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);
});

it("US8-S2: a refusal disables GoTo, describes it and hides the push words", async () => {
  observe({ ...aimed(PUSH), goto_refusal: "the night has no sync yet" });
  await settle();
  const region = target();
  const go = within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;
  expect(go.disabled).toBe(true);
  const described = go.getAttribute("aria-describedby");
  expect(described).toBeTruthy();
  expect(document.getElementById(described!)?.textContent).toBe("the night has no sync yet");
  expect(within(region).queryByText("or push the tube there")).toBeNull();
});

it("US8-S2: Track holding another target says GoTo hands it the new target", async () => {
  observe({ ...aimed(PUSH), track: SATURN });
  await settle();
  const region = target();
  expect((within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement).disabled).toBe(false);
  expect(within(region).getByText("Track is on: GoTo hands Track the new target.")).toBeTruthy();
});
