// Oracles: US8-S1 and US8-S2's GoTo name, push words, Track hand-over and refusal.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, observe, PUSH } from "../test/observe";
import { SATURN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const before = (a: Element, b: Element) =>
  expect(Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S1: GoTo names its target after Track's line and starts a GoTo", async () => {
  const { requests } = observe(aimed(PUSH));
  await settle();
  const region = target();
  const go = within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;
  expect(go.disabled).toBe(false);
  expect(within(region).getByText("or push the tube there")).toBeTruthy();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("false");
  before(track, go);
  expect(within(region).queryByRole("button", { name: "GoTo again" })).toBeNull();
  fireEvent.click(go);
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);
});

it("US8-S2: a refusal disables GoTo, and Track on another target says the GoTo hands over", async () => {
  observe({ ...aimed(PUSH), goto_refusal: "the night has no sync yet" });
  await settle();
  let region = target();
  const refused = within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;
  expect(refused.disabled).toBe(true);
  const describedBy = refused.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy!)?.textContent).toBe("the night has no sync yet");
  expect(within(region).queryByText("or push the tube there")).toBeNull();

  cleanup();
  observe({ ...aimed(PUSH), track: SATURN });
  await settle();
  region = target();
  const go = within(region).getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement;
  expect(go.disabled).toBe(false);
  expect(within(region).getByText("Track is on: GoTo hands Track the new target.")).toBeTruthy();
});
