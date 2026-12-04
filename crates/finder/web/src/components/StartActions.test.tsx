// Oracles: 063 US3-S1/S2, FR-001, FR-016/017/020 and US17's V fixture.
// Words, requests and read counts are exact; no numerical tolerance applies.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function open(name: string) {
  const card = screen.getByRole("region", { name });
  const header = within(card).getByRole("button", { name });
  if (header.getAttribute("aria-expanded") !== "true") fireEvent.click(header);
  return within(card);
}

function setupCalls(api: ReturnType<typeof rig>) {
  return api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/setup"));
}

function post(action: string) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) };
}

it("US3-S1: skips and undoes a skip with a read after each write", async () => {
  vi.useFakeTimers();
  const api = rig("/start", { session: paired, setup: V });
  await act(async () => {});
  const improve = open("Improve GoTo");
  const skip = improve.getByRole("button", { name: "Skip" });
  const description = document.getElementById(skip.getAttribute("aria-describedby")!);
  expect(description?.textContent).toBe("GoTos land a few degrees off before they correct.");
  expect(improve.queryByRole("button", { name: "Undo skip" })).toBeNull();
  await act(async () => fireEvent.click(skip));
  expect(setupCalls(api)).toEqual([["/api/setup"], ["/api/setup/steps/improve_goto", post("skip")], ["/api/setup"]]);

  const lineUp = open("Line up");
  expect(lineUp.queryByRole("button", { name: "Skip" })).toBeNull();
  await act(async () => fireEvent.click(lineUp.getByRole("button", { name: "Undo skip" })));
  expect(setupCalls(api).slice(3)).toEqual([["/api/setup/steps/line_up", post("unskip")], ["/api/setup"]]);
});

it("US3-S2: redoes a kept result and keeps a refused Keep inside its own card without reading", async () => {
  vi.useFakeTimers();
  const first = rig("/start", { session: paired, setup: V });
  await act(async () => {});
  let equipment = open("Equipment & site");
  expect(equipment.queryByRole("button", { name: "Keep" })).toBeNull();
  await act(async () => fireEvent.click(equipment.getByRole("button", { name: "Redo" })));
  expect(setupCalls(first)).toEqual([["/api/setup"], ["/api/setup/steps/equipment", post("redo")], ["/api/setup"]]);
  first.unmount();

  const view = structuredClone(V);
  view.setup.steps[0] = {
    id: "equipment",
    state: "not_done",
    reason: "Set the site again on Start",
    unavailable: "Set the site again on Start",
    missing: ["site"],
    kept: { what: "site", from: 1768305600 },
  };
  const second = rig("/start", {
    session: paired,
    setup: view,
    answers: {
      "POST /api/setup/steps/equipment": {
        status: 409,
        body: { error: "only tonight's result closes equipment now" },
      },
    },
  });
  await act(async () => {});
  equipment = open("Equipment & site");
  expect(equipment.queryByRole("button", { name: "Redo" })).toBeNull();
  await act(async () => fireEvent.click(equipment.getByRole("button", { name: "Keep" })));
  expect(setupCalls(second)).toEqual([["/api/setup"], ["/api/setup/steps/equipment", post("keep")]]);
  expect(equipment.getByRole("alert").textContent).toBe("only tonight's result closes equipment now");
});

it.each([
  ["Improve GoTo", "improve_goto", "Skip", "skip"],
  ["Line up", "line_up", "Undo skip", "unskip"],
  ["Equipment & site", "equipment", "Redo", "redo"],
])("FR-020: a refused %s action stays in its card and sends no read", async (name, id, label, action) => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: { [`POST /api/setup/steps/${id}`]: { status: 409, body: { error: "The step could not be saved." } } },
  });
  await act(async () => {});
  const card = open(name);
  await act(async () => fireEvent.click(card.getByRole("button", { name: label })));
  expect(card.getByRole("alert").textContent).toBe("The step could not be saved.");
  expect(setupCalls(api)).toEqual([["/api/setup"], [`/api/setup/steps/${id}`, post(action)]]);
});

it("FR-001: shows the write's view before its follow-up read completes", async () => {
  const skipped = structuredClone(V);
  skipped.setup.steps[3]!.state = "skipped";
  const api = rig("/start", {
    session: paired,
    setup: V,
    answers: { "POST /api/setup/steps/improve_goto": { body: skipped } },
  });
  await screen.findByRole("region", { name: "Setup checklist" });
  const card = open("Improve GoTo");
  const serve = api.fetch.getMockImplementation()!;
  let finishRead!: (response: Response) => void;
  api.fetch.mockImplementation((input, init) =>
    String(input) === "/api/setup"
      ? new Promise((resolve) => {
          finishRead = resolve;
        })
      : serve(input, init),
  );
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Skip" })));
  expect(finishRead).toBeTypeOf("function");
  expect(card.getByRole("button", { name: "Improve GoTo" }).textContent).toContain("Skipped");
  expect(card.queryByRole("button", { name: "Skip" })).toBeNull();
  expect(card.getByRole("button", { name: "Undo skip" })).toBeTruthy();
  await act(async () => finishRead(new Response(JSON.stringify(skipped))));
});
