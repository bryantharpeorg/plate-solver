// Oracles: 063 US11-S1–S6 and FR-034; sessions, checklists and solves are saved fixtures.
// Names, paths and request order are exact (no tolerance); polling uses an injected clock.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, N, V, paired, rig, stub, unpaired } from "../test/frame";
import { App } from "../App";
import { K, LiveSource, live } from "../test/observe";
import { SIMILAR_M42 } from "../test/fixtures";

const banner = () => within(screen.getByRole("link", { name: "Finder home" }).closest("header")!);
const noSiteChip = () => {
  expect(banner().queryByRole("button", { name: /^Site/ })).toBeNull();
  expect(banner().queryByRole("button", { name: "Set your site" })).toBeNull();
  expect(banner().queryByLabelText("Set your site", { exact: true })).toBeNull();
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it.each([
  { path: "/", setup: V },
  { path: "/start", setup: I },
])("US11-S1: with a kind at $path, the banner keeps its controls and has no site chip", async ({ path, setup }) => {
  const api = rig(path, { session: paired, setup });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(banner().queryByRole("button", { name: "Frames" })).toBeNull();
  expect(banner().getByRole("button", { name: "Choose target" })).toBeTruthy();
  noSiteChip();
});

it.each([
  { path: "/start", session: unpaired, chip: "Site 40.0° N" },
  { path: "/tools", session: unpaired, chip: "Site 40.0° N" },
  { path: "/start", session: { ...unpaired, site: null }, chip: "Set your site" },
])("US11-S2: $path shows $chip only after the first good session read", async ({ path, session, chip }) => {
  const api = rig(path, { session, setup: N });
  noSiteChip();
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(banner().getByRole("button", { name: chip })).toBeTruthy();
});

it("US11-S3: the chip pushes Start, and choosing a kind reads the session and removes the chip", async () => {
  vi.useFakeTimers();
  const api = rig("/tools", { session: unpaired, setup: N, answers: { "PUT /api/setup/kind": { body: V } } });
  await act(async () => {});
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(1);
  const push = vi.spyOn(window.history, "pushState");
  await act(async () => fireEvent.click(banner().getByRole("button", { name: "Site 40.0° N" })));
  expect(push.mock.calls).toEqual([[null, "", "/start"]]);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
  expect(screen.getByText("Choose what is at the focuser tonight.")).toBeTruthy();

  const events: string[] = [];
  const serve = api.fetch.getMockImplementation()!;
  api.fetch.mockImplementation(async (input, init) => {
    if (String(input) === "/api/session") events.push("GET /api/session");
    const response = await serve(input, init);
    if (String(input) === "/api/setup/kind" && init?.method === "PUT") events.push("PUT answered");
    return response;
  });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Visual session" })));
  expect(events).toEqual(["PUT answered", "GET /api/session"]);
  expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  noSiteChip();
});

it("US11-S4: the guidance links to Start and pushes it to set the site", async () => {
  const api = rig("/", { session: { ...paired, site: null, guidance: { class: "no_site" } }, setup: V });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  const guidance = screen.getByRole("region", { name: /^Target / });
  const link = within(guidance).getByRole("link", { name: "Set your site" });
  expect(link.getAttribute("href")).toBe("/start");
  expect(guidance.textContent).toContain("A site is needed. Set your site on Start.");
  const push = vi.spyOn(window.history, "pushState");
  await act(async () => fireEvent.click(link));
  expect(push.mock.calls).toEqual([[null, "", "/start"]]);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
});

it("US11-S5: the next targets' Set your site pushes Start", async () => {
  stub({
    session: { ...unpaired, site: null, node: K.node },
    setup: V,
    answers: { "GET /api/similar": { body: SIMILAR_M42 } },
  });
  window.history.replaceState(null, "", "/");
  LiveSource.made = [];
  vi.stubGlobal("EventSource", LiveSource);
  render(<App />);
  await act(async () => {});
  act(() => LiveSource.made[0]!.emit(live(K)));
  const next = await screen.findByRole("region", { name: "What to look at next" });
  const button = await within(next).findByRole("button", { name: "Set your site" });
  const push = vi.spyOn(window.history, "pushState");
  await act(async () => fireEvent.click(button));
  expect(push.mock.calls).toEqual([[null, "", "/start"]]);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
});

it("FR-034: a failed first read hides the chip, and later failures retain the last good no-kind read", async () => {
  vi.useFakeTimers();
  rig("/tools", {
    session: unpaired,
    setup: N,
    answers: {
      "GET /api/session": [
        { status: 500, body: { error: "down" } },
        { body: unpaired },
        { status: 500, body: { error: "down" } },
      ],
    },
  });
  noSiteChip();
  await act(async () => {});
  expect(screen.getByRole("alert").textContent).toBe("down");
  noSiteChip();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(banner().getByRole("button", { name: "Site 40.0° N" })).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.getByRole("alert").textContent).toBe("down");
  expect(banner().getByRole("button", { name: "Site 40.0° N" })).toBeTruthy();
});
