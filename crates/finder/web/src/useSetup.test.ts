import { act, cleanup, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getSetup } from "./api";
import { I, N, V, rig, stub, unpaired } from "./test/frame";
import { SIMILAR_M42 } from "./test/fixtures";
import { useSetup } from "./useSetup";

// Oracles: 063 US17-S1/S3's wire answers and exact request cadence. Vitest's
// external clock advances the specified 5 s ticks; no machine timing is used.
beforeEach(() => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US17-S1: reads at load and each visible 5 s tick, keeping V past junk and failures", async () => {
  vi.useFakeTimers();
  const { fetch, sources } = stub({
    answers: {
      "GET /api/setup": [
        { body: V },
        { body: { status: "ok" } },
        { status: 500, body: { error: "down" } },
        new Error("offline"),
      ],
    },
  });
  const reads = () => fetch.mock.calls.filter(([url]) => url === "/api/setup").length;
  const { result, unmount } = renderHook(() => useSetup());
  await act(async () => {});
  expect(reads()).toBe(1);
  expect(result.current.setup).toEqual(V.setup);
  for (const count of [2, 3, 4]) {
    await act(() => vi.advanceTimersByTimeAsync(4999));
    expect(reads()).toBe(count - 1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(reads()).toBe(count);
    expect(result.current.setup).toEqual(V.setup);
  }
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  await act(() => vi.advanceTimersByTimeAsync(10000));
  expect(reads()).toBe(4);
  expect(result.current.setup).toEqual(V.setup);
  expect(sources).toHaveLength(0);
  unmount();
});

it("US17-S3: the /tools rig looks past failed and junk checklists and keeps a kind write", async () => {
  const first = rig("/tools", {
    session: unpaired,
    setup: N,
    answers: {
      "GET /api/setup": [
        { status: 500, body: { error: "down" } },
        new Error("offline"),
        { body: { status: "ok" } },
        { body: V },
      ],
      "GET /api/session": { body: unpaired },
      "PUT /api/setup/kind": { body: I },
    },
  });
  await screen.findByRole("heading", { level: 1, name: "Tools" });
  expect(window.location.pathname).toBe("/tools");
  expect(await (await fetch("/api/session")).json()).toEqual({ ...unpaired, session_kind: "visual" });
  expect(await (await fetch("/api/health")).json()).toEqual({
    version: "test",
    database: { catalog: "fixture", stars: 1 },
  });
  expect(await (await fetch("/api/similar")).json()).toEqual(SIMILAR_M42);
  expect(await (await fetch("/api/elsewhere")).json()).toEqual({ version: "test" });
  const write = await fetch("/api/setup/kind", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "imaging" }),
  });
  expect(write.status).toBe(200);
  expect(await write.json()).toEqual(I);
  expect(await (await fetch("/api/session")).json()).toEqual({ ...unpaired, session_kind: "imaging" });
  first.unmount();

  rig("/tools", { session: unpaired, setup: N, answers: { "PUT /api/setup/kind": { body: I } } });
  await screen.findByRole("heading", { level: 1, name: "Tools" });
  expect(await (await fetch("/api/session")).json()).toEqual(unpaired);
  const second = await fetch("/api/setup/kind", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "imaging" }),
  });
  expect(second.status).toBe(200);
  expect(await second.json()).toEqual(I);
  expect(await (await fetch("/api/setup")).json()).toEqual(I);
  expect(await (await fetch("/api/session")).json()).toEqual({ ...unpaired, session_kind: "imaging" });
});

it("resumes on visibility, accepts a write's view and refreshes, and removes its poll on unmount", async () => {
  vi.useFakeTimers();
  const api = stub({ setup: V });
  const { result, unmount } = renderHook(() => useSetup());
  expect(result.current.setup).toBeNull();
  await act(async () => {});
  act(() => result.current.show(I.setup));
  expect(result.current.setup).toEqual(I.setup);
  await act(() => result.current.refresh());
  expect(result.current.setup).toEqual(V.setup);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(() => vi.advanceTimersByTimeAsync(10000));
  expect(api.fetch).toHaveBeenCalledTimes(2);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(api.fetch).toHaveBeenCalledTimes(3);
  unmount();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(api.fetch).toHaveBeenCalledTimes(3);
});

it.each([
  { body: null },
  { body: { setup: null } },
  { body: { setup: [] } },
  { body: { setup: "visual" } },
  { status: 201, body: V },
])("rejects an answer without a 200 checklist object: %j", async (answer) => {
  stub({ answers: { "GET /api/setup": answer } });
  expect(await getSetup()).toBeNull();
});

it("ignores malformed JSON", async () => {
  stub();
  vi.mocked(fetch).mockResolvedValueOnce(new Response("not JSON"));
  expect(await getSetup()).toBeNull();
});

it("the rig keeps the last read kind, honours an explicit session kind, and answers setup actions", async () => {
  stub({ session: unpaired, setup: N, answers: { "GET /api/setup": [{ body: V }, { body: { status: "ok" } }] } });
  expect(await (await fetch("/api/setup")).json()).toEqual(V);
  expect(await (await fetch("/api/setup")).json()).toEqual({ status: "ok" });
  expect(await (await fetch("/api/session")).json()).toEqual({ ...unpaired, session_kind: "visual" });
  expect(await (await fetch("/api/setup/steps/line_up", { method: "POST" })).json()).toEqual(N);
  expect(await (await fetch("/api/setup")).json()).toEqual(N);
  expect(await (await fetch("/api/session")).json()).toEqual(unpaired);

  stub({ session: { ...unpaired, session_kind: "imaging" }, setup: V });
  expect(await (await fetch("/api/session")).json()).toEqual({ ...unpaired, session_kind: "imaging" });
  expect(await (await fetch("/api/setup/reset", { method: "POST" })).json()).toEqual(V);
  expect(await (await fetch("/api/setup")).json()).toEqual(V);
});
