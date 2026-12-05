// Oracles: 063 US13-S1–S6, FR-042 and the spec's V0/I0 checklist fixtures.
// Paths, headings, history calls and setup-read counts are exact. Polling uses
// an injected clock; the saved paired session supplies the solved field control.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../App";
import { I, I0, V, V0, paired, rig, unpaired } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function start(path = "/start") {
  expect(window.location.pathname).toBe(path);
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
  expect(
    within(screen.getByRole("main")).queryByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeNull();
}

function observe() {
  expect(window.location.pathname).toBe("/");
  expect(
    within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeTruthy();
}

function openObserve() {
  fireEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: "Observe" }));
}

it.each(
  [V0, I0].flatMap((setup) =>
    [
      ["/", "/start"],
      ["/imaging?from=old#here", "/start?from=old#here"],
      ["/elsewhere", "/start"],
    ].map(([path, destination]) => ({ setup, kind: setup.setup.kind, path: path!, destination: destination! })),
  ),
)("US13-S1: without tonight's evidence, $kind at $path replaces with Start", async ({ setup, path, destination }) => {
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  const api = rig(path, { session: unpaired, setup });
  replace.mockClear(); // Exclude the rig's initial URL, before any read answers.
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(api.fetch).toHaveBeenCalledWith("/api/setup");
  expect(replace.mock.calls).toEqual([[null, "", destination]]);
  expect(push).not.toHaveBeenCalled();
  expect(window.location.pathname + window.location.search + window.location.hash).toBe(destination);
  start();
  expect(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: "Observe" })).toBeTruthy();
});

it.each([
  {
    label: "arriving frames that never solved",
    session: {
      ...unpaired,
      field: { fov_deg: null, db_min_fov_deg: 10, db_max_fov_deg: 30, unsolved_s: 40 },
    },
  },
  { label: "a solved field", session: paired },
])("US13-S2: $label cannot replace the checklist's evidence", async ({ session }) => {
  const replace = vi.spyOn(window.history, "replaceState");
  rig("/", { session, setup: V0 });
  replace.mockClear();
  await act(async () => {});
  expect(replace.mock.calls).toEqual([[null, "", "/start"]]);
  start();
});

it("US13-S3: later evidence leaves Start shown, and navigation in the tab opens by kind", async () => {
  vi.useFakeTimers();
  const api = rig("/", {
    session: unpaired,
    answers: { "GET /api/setup": [{ body: V0 }, { body: V }] },
  });
  await act(async () => {});
  start();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/setup")).toHaveLength(2);
  // The changed badge proves the second answer reached the page.
  expect(
    within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: /Start/ }).textContent,
  ).toContain("2/5");
  start();
  const push = vi.spyOn(window.history, "pushState");
  await act(async () => openObserve());
  expect(push.mock.calls).toEqual([[null, "", "/"]]);
  observe();
  window.history.replaceState(null, "", "/start");
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  start();
  window.history.replaceState(null, "", "/");
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  observe();
});

it("FR-042: popstate alone opens a typed page without tonight's evidence", async () => {
  rig("/", { session: unpaired, setup: V0 });
  await act(async () => {});
  start();
  window.history.replaceState(null, "", "/");
  const replace = vi.spyOn(window.history, "replaceState");
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  observe();
  expect(replace).not.toHaveBeenCalled();
});

it.each([
  { setup: V, path: "/", heading: "Observe" },
  { setup: I, path: "/imaging", heading: "Imaging" },
])("US13-S4: tonight's evidence opens $path at load", async ({ setup, path, heading }) => {
  const replace = vi.spyOn(window.history, "replaceState");
  rig(path, { session: unpaired, setup });
  replace.mockClear();
  await act(async () => {});
  expect(window.location.pathname).toBe(path);
  if (path === "/")
    expect(
      within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
    ).toBeTruthy();
  else expect(screen.getByRole("heading", { name: heading, level: 1 })).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});

it("US13-S4: losing evidence after the load's choice leaves Observe shown", async () => {
  vi.useFakeTimers();
  const replace = vi.spyOn(window.history, "replaceState");
  const api = rig("/", {
    session: unpaired,
    answers: { "GET /api/setup": [{ body: V }, { body: V0 }] },
  });
  replace.mockClear();
  await act(async () => {});
  observe();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/setup")).toHaveLength(2);
  expect(
    within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: /Start/ }).textContent,
  ).toContain("1/5");
  observe();
  expect(replace).not.toHaveBeenCalled();
});

it("US13-S5: a new mount chooses again after tonight's evidence is cleared", async () => {
  const replace = vi.spyOn(window.history, "replaceState");
  const api = rig("/", { session: unpaired, setup: V });
  replace.mockClear();
  await act(async () => {});
  observe();
  await act(async () => openObserve());
  observe();
  api.unmount();
  const serve = api.fetch.getMockImplementation()!;
  api.fetch.mockImplementation((input, init) =>
    String(input) === "/api/setup" ? Promise.resolve(Response.json(V0)) : serve(input, init),
  );
  window.history.replaceState(null, "", "/");
  render(<App />);
  await act(async () => {});
  start();
  expect(replace.mock.calls).toEqual([
    [null, "", "/"],
    [null, "", "/start"],
  ]);
});

it("US13-S6: navigation before good reads bypasses the fresh-tab choice", async () => {
  vi.useFakeTimers();
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  rig("/tools", {
    session: unpaired,
    answers: {
      "GET /api/session": [{ status: 500, body: { error: "down" } }, { body: unpaired }],
      "GET /api/setup": [{ status: 500, body: { error: "down" } }, { body: V0 }],
    },
  });
  replace.mockClear();
  fireEvent.click(screen.getByRole("link", { name: "Back to console" }));
  expect(push.mock.calls).toEqual([[null, "", "/"]]);
  expect(window.location.pathname).toBe("/");
  await act(async () => {});
  await act(() => vi.advanceTimersByTimeAsync(5000));
  observe();
  expect(screen.queryByRole("group", { name: "Session kind" })).toBeNull();
  expect(replace).not.toHaveBeenCalled();
});

it.each([true, false])("US13-S6: waits for a first good checklist answer (eventually answers: %s)", async (answers) => {
  vi.useFakeTimers();
  const replace = vi.spyOn(window.history, "replaceState");
  const down = { status: 500, body: { error: "down" } };
  const api = rig("/", {
    session: { ...unpaired, session_kind: "visual" },
    answers: { "GET /api/setup": answers ? [down, { body: V }] : down },
  });
  replace.mockClear();
  start("/");
  await act(async () => {});
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(1);
  start("/");
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/setup")).toHaveLength(2);
  if (answers) observe();
  else {
    start("/");
    await act(() => vi.advanceTimersByTimeAsync(10000));
    expect(api.fetch.mock.calls.filter(([url]) => url === "/api/setup")).toHaveLength(4);
    start("/");
  }
  expect(replace).not.toHaveBeenCalled();
});
