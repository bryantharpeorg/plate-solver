// Oracles: 063 US1-S1–S5's exact words, order and requests, over US17's fixtures.
// Text, attributes and request counts are exact; there is no numerical tolerance.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError, putSetupKind } from "../api";
import { I, N, V, paired, rig, stub, unpaired } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const visualNames = ["Equipment & site", "Focus the finder camera", "First solve", "Improve GoTo", "Line up"];
const imagingNames = [...visualNames.slice(0, 4), "Focus the imaging camera", "Line up", "Darks & flats"];

function cards(names: string[]) {
  const checklist = screen.getByRole("region", { name: "Setup checklist" });
  const regions = names.map((name) => within(checklist).getByRole("region", { name }));
  regions.slice(1).forEach((region, index) => {
    expect(regions[index]!.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  return regions.map((region, index) => ({
    region,
    header: within(region).getByRole("button", { name: names[index]! }),
  }));
}

function expanded(names: string[], open: string | null) {
  for (const { header } of cards(names)) {
    expect(header.getAttribute("aria-expanded")).toBe(String(header.getAttribute("aria-label") === open));
  }
}

it("US1-S1: asks what is at the focuser before showing a checklist", async () => {
  rig("/start", { session: paired, setup: N });
  expect(await screen.findByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
  const main = screen.getByRole("main");
  const group = within(main).getByRole("group", { name: "Session kind" });
  for (const [name, line] of [
    ["Visual session", "An eyepiece at the focuser"],
    ["Imaging session", "The imaging camera at the focuser"],
  ]) {
    const button = within(group).getByRole("button", { name: name! });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.textContent).toContain(line);
  }
  expect(await within(group).findByText("Choose what is at the focuser tonight.")).toBeTruthy();
  expect(within(main).queryByRole("region", { name: "Setup checklist" })).toBeNull();
  const foot = within(main).getByRole("navigation", { name: "Start's foot" });
  expect((await within(foot).findByRole("link", { name: "Tools" })).getAttribute("href")).toBe("/tools");
  expect(within(foot).queryByRole("link", { name: "Observe" })).toBeNull();
  expect(within(foot).queryByRole("link", { name: "Image" })).toBeNull();
  expect(within(main).queryByRole("status")).toBeNull();
  expect(within(main).queryByRole("alert")).toBeNull();
});

it("US1-S2: shows the visual checklist in order with only the next card open", async () => {
  rig("/start", { session: paired, setup: V });
  const checklist = await screen.findByRole("region", { name: "Setup checklist" });
  const group = screen.getByRole("group", { name: "Session kind" });
  expect(within(group).getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  expect(within(group).getByRole("button", { name: "Imaging session" }).getAttribute("aria-pressed")).toBe("false");
  expect(checklist.textContent).toContain("2 of 5 done");
  const states = ["Done", "Done", "Next", "Not done", "Skipped"];
  cards(visualNames).forEach(({ header }, index) => {
    expect(header.textContent).toContain(["①", "②", "③", "④", "⑤"][index]);
    expect(header.textContent).toContain(states[index]);
  });
  expanded(visualNames, "First solve");
  expect(screen.getByRole("region", { name: "First solve" }).textContent).toContain("No push-to; no GoTo.");
  const foot = within(screen.getByRole("main")).getByRole("navigation", { name: "Start's foot" });
  expect(checklist.compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(foot).getByRole("link", { name: "Observe" }).getAttribute("href")).toBe("/");
  expect(within(foot).getByRole("link", { name: "Tools" }).getAttribute("href")).toBe("/tools");
});

it("US1-S3: opens one card at a time, then closes it when pressed again", async () => {
  rig("/start", { session: paired, setup: V });
  await screen.findByRole("region", { name: "Setup checklist" });
  const [equipment, focus, solve] = cards(visualNames);
  fireEvent.click(equipment!.header);
  expanded(visualNames, "Equipment & site");
  expect(equipment!.region.textContent).toContain("Kept from 13 Jan");
  expect(solve!.region.textContent).not.toContain("No push-to; no GoTo.");
  fireEvent.click(focus!.header);
  expanded(visualNames, "Focus the finder camera");
  expect(focus!.region.textContent).toContain("Good enough · focus anyway?");
  fireEvent.click(focus!.header);
  expanded(visualNames, null);
  expect(focus!.region.textContent).not.toContain("Good enough · focus anyway?");
});

it("US1-S4: shows seven imaging steps and offers the foot's links only when paired", async () => {
  const first = rig("/start", { session: unpaired, setup: I });
  const checklist = await screen.findByRole("region", { name: "Setup checklist" });
  expect(screen.getByRole("button", { name: "Imaging session" }).getAttribute("aria-pressed")).toBe("true");
  const steps = cards(imagingNames);
  steps.forEach(({ header }, index) => {
    expect(header.textContent).toContain(["①", "②", "③", "④", "⑤", "⑥", "⑦"][index]);
  });
  expect(steps[6]!.header.textContent).toContain("optional");
  expanded(imagingNames, "Equipment & site");
  expect(steps[0]!.header.textContent).toContain("Next");
  expect(steps[0]!.region.textContent).toContain("Not paired · pair it in Settings");
  expect(steps[4]!.header.textContent).toContain("Done");
  expect(checklist.textContent).toContain("2 of 6 done");
  let foot = screen.getByRole("navigation", { name: "Start's foot" });
  expect(within(foot).queryByRole("link", { name: "Image" })).toBeNull();
  expect(within(foot).queryByRole("link", { name: "Tools" })).toBeNull();
  first.unmount();

  rig("/start", { session: paired, setup: I });
  await screen.findByRole("region", { name: "Setup checklist" });
  foot = screen.getByRole("navigation", { name: "Start's foot" });
  expect((await within(foot).findByRole("link", { name: "Image" })).getAttribute("href")).toBe("/imaging");
  expect(within(foot).getByRole("link", { name: "Tools" }).getAttribute("href")).toBe("/tools");
});

it("US1-S5: saves a new kind, ignores the pressed kind and keeps a refusal in its group", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: N,
    answers: {
      "PUT /api/setup/kind": [{ body: V }, { status: 409, body: { error: "the kind could not be saved" } }],
    },
  });
  await act(async () => {});
  const group = screen.getByRole("group", { name: "Session kind" });
  const visual = within(group).getByRole("button", { name: "Visual session" });
  const requests = () => api.fetch.mock.calls.filter(([url]) => url === "/api/setup/kind");
  const reads = () => api.fetch.mock.calls.filter(([url]) => url === "/api/setup").length;
  expect(reads()).toBe(1);
  await act(async () => fireEvent.click(visual));
  expect(requests()).toHaveLength(1);
  expect(requests()[0]![1]).toEqual({
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "visual" }),
  });
  expect(reads()).toBe(2);
  expect(visual.getAttribute("aria-pressed")).toBe("true");
  expanded(visualNames, "First solve");
  await act(async () => fireEvent.click(visual));
  expect(requests()).toHaveLength(1);
  expect(reads()).toBe(2);
  await act(async () => fireEvent.click(within(group).getByRole("button", { name: "Imaging session" })));
  expect(requests()).toHaveLength(2);
  expect(requests()[1]![1]?.body).toBe(JSON.stringify({ kind: "imaging" }));
  expect(within(group).getByRole("alert").textContent).toBe("the kind could not be saved");
  expect(visual.getAttribute("aria-pressed")).toBe("true");
  expect(reads()).toBe(2);
});

it("FR-001: shows a kind write's answer while its follow-up read is still pending", async () => {
  const api = rig("/start", { setup: N, answers: { "PUT /api/setup/kind": { body: V } } });
  await screen.findByText("Choose what is at the focuser tonight.");
  const serve = api.fetch.getMockImplementation()!;
  let finishRead!: (response: Response) => void;
  let written = false;
  api.fetch.mockImplementation((input, init) => {
    if (String(input) === "/api/setup/kind") written = true;
    if (written && String(input) === "/api/setup")
      return new Promise((resolve) => {
        finishRead = resolve;
      });
    return serve(input, init);
  });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Visual session" })));
  expect(finishRead).toBeTypeOf("function");
  expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  expanded(visualNames, "First solve");
  await act(async () => finishRead(new Response(JSON.stringify(V))));
});

it("FR-004–006: keeps a null next closed, names an unknown step, and shows its lines only when open", async () => {
  const view = {
    ...V.setup,
    next: null,
    steps: [
      {
        id: "toString",
        state: "not_done" as const,
        reason: "A new step needs attention.",
        unavailable: null,
        note: "An extra note.",
        kept: { what: "equipment", from: null },
        check: "Check the equipment.",
      },
    ],
    counts: { done: 0, of: 1 },
  };
  const api = rig("/start", { session: paired, setup: { setup: view } });
  const region = await screen.findByRole("region", { name: "toString" });
  const header = within(region).getByRole("button", { name: "toString" });
  expect(header.getAttribute("aria-expanded")).toBe("false");
  expect(region.textContent).not.toContain("A new step needs attention.");
  fireEvent.click(header);
  expect(region.textContent).toContain("A new step needs attention.An extra note.KeptCheck the equipment.");
  fireEvent.click(header);
  expect(header.getAttribute("aria-expanded")).toBe("false");
  expect(region.textContent).not.toContain("Check the equipment.");
  const foot = screen.getByRole("navigation", { name: "Start's foot" });
  fireEvent.click(within(foot).getByRole("link", { name: "Tools" }));
  expect(window.location.pathname).toBe("/tools");
  expect(screen.getByRole("heading", { name: "Tools", level: 1 })).toBeTruthy();
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/setup")).toHaveLength(1);
});

it("FR-005: preserves a card choice across polls and opens the next card on a change of kind", async () => {
  vi.useFakeTimers();
  rig("/start", {
    setup: V,
    answers: {
      "GET /api/setup": [{ body: V }, { body: { setup: { ...V.setup, next: "improve_goto" } } }],
      "PUT /api/setup/kind": { body: I },
    },
  });
  await act(async () => {});
  const equipment = cards(visualNames)[0]!.header;
  fireEvent.click(equipment);
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expanded(visualNames, "Equipment & site");
  fireEvent.click(equipment);
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expanded(visualNames, null);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Imaging session" })));
  expanded(imagingNames, "Equipment & site");
});

it("the kind writer handles running procedures, stop and invalid success views by the API contract", async () => {
  const api = stub({
    answers: {
      "PUT /api/setup/kind": [
        { body: I },
        { status: 409, body: { running: ["the stack"] } },
        { status: 409, body: { error: "the kind could not be saved" } },
        { body: { setup: [] } },
      ],
    },
  });
  await expect(putSetupKind("imaging", false)).resolves.toEqual({ setup: I.setup });
  expect(api.fetch.mock.calls[0]![1]?.body).toBe(JSON.stringify({ kind: "imaging" }));
  await expect(putSetupKind("visual")).resolves.toEqual({ running: ["the stack"] });
  await expect(putSetupKind("visual", true)).rejects.toEqual(new ApiError("the kind could not be saved"));
  expect(api.fetch.mock.calls[2]![1]?.body).toBe(JSON.stringify({ kind: "visual", stop: true }));
  await expect(putSetupKind("visual")).resolves.toEqual({ setup: null });
});
