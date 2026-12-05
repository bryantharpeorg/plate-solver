// Oracles: US8-S1 and US8-S2's buttons, words and requests.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, observe, PUSH } from "../test/observe";
import { SATURN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const goto = () => within(target()).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S1: GoTo names its target after Track, with the push words", async () => {
  const { requests } = observe(aimed(PUSH));
  await settle();
  const region = target();
  const go = goto();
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

it("US8-S2: a refusal disables GoTo and replaces the push words", async () => {
  observe({ ...aimed(PUSH), goto_refusal: "the night has no sync yet" });
  await settle();
  const go = goto();
  expect(go.disabled).toBe(true);
  const describedBy = go.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy!)?.textContent).toBe("the night has no sync yet");
  expect(within(target()).queryByText("or push the tube there")).toBeNull();
});

it("US8-S2: Track holding a planet says GoTo hands it the target", async () => {
  observe({ ...aimed(PUSH), track: SATURN });
  await settle();
  expect(goto().disabled).toBe(false);
  expect(within(target()).getByText("Track is on: GoTo hands Track the new target.")).toBeTruthy();
});
