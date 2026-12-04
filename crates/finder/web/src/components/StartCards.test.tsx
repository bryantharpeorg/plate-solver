// Oracles: 063 US4-S1/S2, FR-021/022 and the shared I and V fixtures.
// Words, order, coordinates and requests are exact; no numerical tolerance applies.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function equipment() {
  const card = within(screen.getByRole("region", { name: "Equipment & site" }));
  const header = card.getByRole("button", { name: "Equipment & site" });
  if (header.getAttribute("aria-expanded") !== "true") fireEvent.click(header);
  expect(header.getAttribute("aria-expanded")).toBe("true");
  return card;
}

function setupCalls(api: ReturnType<typeof rig>) {
  return api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/setup"));
}

function post(action: string) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) };
}

it("US4-S1: holds the ordered equipment checks and saves the site inside the open card", async () => {
  vi.useFakeTimers();
  const api = rig("/start", { session: paired, setup: I });
  await act(async () => {});
  const card = equipment();
  expect(
    within(card.getByRole("list"))
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Covers off", "Level the base", "12 V before USB", "Imaging camera on before INDI starts"]);
  expect((card.getByRole("textbox", { name: "Latitude" }) as HTMLInputElement).value).toBe("40");
  expect((card.getByRole("textbox", { name: "Longitude" }) as HTMLInputElement).value).toBe("-75");
  fireEvent.change(card.getByRole("textbox", { name: "Latitude" }), { target: { value: "41" } });
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Save site" })));
  expect(api.fetch.mock.calls.filter(([url, init]) => url === "/api/session" && init?.method === "PUT")).toEqual([
    [
      "/api/session",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site: { lat_deg: 41, lon_deg: -75 } }),
      },
    ],
  ]);
  expect(card.getByRole("status").textContent).toBe("Site saved.");
});

it("US4-S2: chooses push-to only or a mount, reads again, and numbers the remaining cards by place", async () => {
  vi.useFakeTimers();
  const missing = structuredClone(V);
  missing.setup.steps[0] = {
    id: "equipment",
    state: "not_done",
    reason: "No mount answers: 12 V before USB, or choose push-to only",
    unavailable: "No mount answers: 12 V before USB, or choose push-to only",
    missing: ["mount"],
  };
  missing.setup.next = "equipment";
  const first = rig("/start", { session: paired, setup: missing });
  await act(async () => {});
  let card = equipment();
  expect(card.queryByRole("button", { name: "I have a mount" })).toBeNull();
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Push-to only" })));
  expect(setupCalls(first)).toEqual([
    ["/api/setup"],
    ["/api/setup/steps/equipment", post("push_to_only")],
    ["/api/setup"],
  ]);
  first.unmount();

  const pushTo = structuredClone(V);
  pushTo.setup.steps = pushTo.setup.steps.filter((step) => step.id !== "improve_goto");
  pushTo.setup.steps.find((step) => step.id === "first_solve")!.note = "Push-to only";
  const second = rig("/start", { session: paired, setup: pushTo });
  await act(async () => {});
  card = equipment();
  expect(card.queryByRole("button", { name: "Push-to only" })).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "Line up" })).getByRole("button", {
      name: "Line up",
    }).textContent,
  ).toContain("④");
  await act(async () => fireEvent.click(card.getByRole("button", { name: "I have a mount" })));
  expect(setupCalls(second)).toEqual([
    ["/api/setup"],
    ["/api/setup/steps/equipment", post("with_mount")],
    ["/api/setup"],
  ]);
  second.unmount();

  rig("/start", { session: paired, setup: V });
  await act(async () => {});
  card = equipment();
  expect(card.queryByRole("button", { name: "Push-to only" })).toBeNull();
  expect(card.queryByRole("button", { name: "I have a mount" })).toBeNull();
});

it("keeps a refused site save in its card without claiming success", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: I,
    answers: { "PUT /api/session": { status: 409, body: { error: "The site could not be saved." } } },
  });
  await act(async () => {});
  const card = equipment();
  fireEvent.change(card.getByRole("textbox", { name: "Latitude" }), { target: { value: "41" } });
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Save site" })));
  expect(card.getByRole("status").textContent).toBe("The site could not be saved.");
  expect(card.queryByText("Site saved.")).toBeNull();
  expect((card.getByRole("textbox", { name: "Latitude" }) as HTMLInputElement).value).toBe("41");
  expect(setupCalls(api)).toEqual([["/api/setup"]]);
});
