// Oracles: 063 US18-S1–S2, FR-040/041 and 069 FR-007 (exact waiting words).
// Paths, headings, request order and history calls are exact; the injected clock
// proves the kind's session read precedes the unpaired session's 5 s poll.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { N, V, rig, unpaired } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US18-S1: keeps Start and the typed path through a failed first session read", async () => {
  vi.useFakeTimers();
  const replace = vi.spyOn(window.history, "replaceState");
  const api = rig("/", {
    session: unpaired,
    setup: V,
    answers: { "GET /api/session": [{ status: 500, body: { error: "down" } }, { body: unpaired }] },
  });
  replace.mockClear(); // The rig sets the initial URL before the first read answers.
  const start = () => {
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Session kind" })).toBeTruthy();
    expect(
      within(screen.getByRole("main")).queryByText("Waiting for the finder camera's first live solve.", {
        exact: true,
      }),
    ).toBeNull();
  };
  start();
  await act(async () => {});
  start();
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("down");
  expect(screen.getByRole("main").contains(alert)).toBe(false);
  expect(screen.getByRole("region", { name: "Setup checklist" })).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Start's foot" })).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(2);
  expect(window.location.pathname).toBe("/");
  expect(
    within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Session kind" })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(replace).not.toHaveBeenCalled();
});

it("US18-S2: re-reads the session after a kind answers and stays on Start", async () => {
  vi.useFakeTimers();
  const api = rig("/start", { session: unpaired, setup: N, answers: { "PUT /api/setup/kind": { body: V } } });
  await act(async () => {});
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/session")).toHaveLength(1);
  const events: { what: string; at: number }[] = [];
  const serve = api.fetch.getMockImplementation()!;
  api.fetch.mockImplementation(async (input, init) => {
    if (String(input) === "/api/session") events.push({ what: "session read", at: Date.now() });
    if (String(input) === "/api/setup/kind") {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const response = await serve(input, init);
      events.push({ what: "kind answered", at: Date.now() });
      return response;
    }
    return serve(input, init);
  });
  const pressedAt = Date.now();
  fireEvent.click(screen.getByRole("button", { name: "Visual session" }));
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(events.map(({ what }) => what)).toEqual(["kind answered", "session read"]);
  expect(events[1]!.at - pressedAt).toBeLessThan(5000);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  const firstSolve = screen.getByRole("region", { name: "First solve" });
  expect(within(firstSolve).getByRole("button", { name: "First solve" }).getAttribute("aria-expanded")).toBe("true");
  window.history.replaceState(null, "", "/");
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  expect(window.location.pathname).toBe("/");
  expect(
    within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeTruthy();
});

it.each(["/", "/imaging", "/elsewhere"])(
  "FR-041: choosing a kind from Start at %s replaces the typed path before its session read",
  async (path) => {
    vi.useFakeTimers();
    const api = rig(path + "?from=old#here", {
      session: unpaired,
      setup: N,
      answers: {
        "GET /api/session": [{ status: 500, body: { error: "down" } }, { body: unpaired }],
        "PUT /api/setup/kind": { body: V },
      },
    });
    await act(async () => {});
    const replace = vi.spyOn(window.history, "replaceState");
    const push = vi.spyOn(window.history, "pushState");
    const serve = api.fetch.getMockImplementation()!;
    const pathsAtRead: string[] = [];
    api.fetch.mockImplementation((input, init) => {
      if (String(input) === "/api/session") pathsAtRead.push(window.location.href);
      return serve(input, init);
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Visual session" })));
    expect(replace.mock.calls).toEqual([[null, "", "/start?from=old#here"]]);
    expect(push).not.toHaveBeenCalled();
    expect(pathsAtRead).toHaveLength(1);
    expect(new URL(pathsAtRead[0]!).pathname).toBe("/start");
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/start?from=old#here");
    expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Visual session" }).getAttribute("aria-pressed")).toBe("true");
  },
);
