import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { S, stub } from "./test/frame";
import { useStatus } from "./useStatus";

// Oracle: 063 US22-S1's wire answers and exact cadence. The stub's delays,
// Date and performance all use the external fake clock; tolerances are zero.
const start = 1768530000000;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "performance", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(start);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US22-S1: reports the last good round trip and device clock, keeping S through junk and a 500", async () => {
  const api = stub({
    answers: {
      "GET /api/status": [{ body: S }, { body: { status: "ok" } }, { status: 500, body: { error: "down" } }],
    },
  });
  const answer = api.fetch.getMockImplementation()!;
  const delays = [38, 120, 0];
  api.fetch.mockImplementation(async (input, init) => {
    const response = await answer(input, init);
    await new Promise((resolve) => setTimeout(resolve, delays.shift() ?? 0));
    return response;
  });
  const urls = () => api.fetch.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith("/api/status"));
  const { result } = renderHook(() => useStatus());
  expect(result.current).toEqual({ status: null, readAt: null });
  expect(urls()).toEqual(["/api/status?device_time=1768530000.000"]);

  await act(() => vi.advanceTimersByTimeAsync(38));
  expect(result.current).toEqual({ status: S.status, readAt: start + 38 });
  await act(() => vi.advanceTimersByTimeAsync(5082));
  expect(urls()).toEqual([
    "/api/status?device_time=1768530000.000",
    "/api/status?round_trip_ms=38&device_time=1768530005.000",
  ]);
  expect(result.current).toEqual({ status: S.status, readAt: start + 38 });
  await act(() => vi.advanceTimersByTimeAsync(5080));
  const expected = [
    "/api/status?device_time=1768530000.000",
    "/api/status?round_trip_ms=38&device_time=1768530005.000",
    "/api/status?round_trip_ms=38&device_time=1768530010.000",
  ];
  expect(urls()).toEqual(expected);
  expect(result.current).toEqual({ status: S.status, readAt: start + 38 });

  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  await act(() => vi.advanceTimersByTimeAsync(10000));
  expect(urls()).toEqual(expected);
  expect(result.current).toEqual({ status: S.status, readAt: start + 38 });
});

it.each([
  { body: null },
  { body: { status: null } },
  { body: { status: [] } },
  { body: { status: {} } },
  { body: { status: { groups: "none" } } },
  { status: 201, body: S },
  new Error("offline"),
])("keeps an empty view and omits round_trip_ms until a good read after %j", async (answer) => {
  const api = stub({ answers: { "GET /api/status": [answer, { body: S }] } });
  const { result } = renderHook(() => useStatus());
  await act(async () => {});
  expect(result.current).toEqual({ status: null, readAt: null });
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(api.fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/status?device_time=1768530000.000",
    "/api/status?device_time=1768530005.000",
  ]);
  expect(result.current).toEqual({ status: S.status, readAt: start + 5000 });
});

it("keeps the last good read through malformed JSON and a rejected request", async () => {
  const api = stub({ status: S });
  const { result } = renderHook(() => useStatus());
  await act(async () => {});
  api.fetch.mockResolvedValueOnce(new Response("not JSON")).mockRejectedValueOnce(new Error("offline"));
  await act(() => vi.advanceTimersByTimeAsync(10000));
  expect(result.current).toEqual({ status: S.status, readAt: start });
  expect(api.fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/status?device_time=1768530000.000",
    "/api/status?round_trip_ms=0&device_time=1768530005.000",
    "/api/status?round_trip_ms=0&device_time=1768530010.000",
  ]);
});
