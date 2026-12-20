// FR-001 and FR-002's oracles are the spec's literal routes, bodies, statuses and words; the
// clock is Vitest's, advanced by the cadence the spec names.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getImagingPlan,
  postImagingPlanStart,
  postImagingPlanStop,
  putImagingPlan,
  putImagingPlanRestAtEnd,
} from "./api";
import { READY } from "./test/imageViews";
import { M45, PLAN_ONE, PLAN_READY, PLAN_RUNNING } from "./test/planViews";
import { useImagingPlan } from "./useImagingPlan";

beforeEach(() => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function serve(...answers: (Response | Error)[]) {
  const queue = [...answers];
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    const next = queue.length > 1 ? queue.shift()! : queue[0]!;
    if (next instanceof Error) throw next;
    return next.clone();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("getImagingPlan", () => {
  it("answers undefined for a console that serves no plan", async () => {
    for (const refusal of [
      answer({}, 404),
      answer({}, 405),
      answer({ error: "this console runs no imaging plan" }, 409),
    ]) {
      serve(refusal);
      expect(await getImagingPlan()).toBeUndefined();
    }
  });

  it("answers the view only for an object holding an items list, else null", async () => {
    for (const [body, view] of [
      [PLAN_READY, PLAN_READY],
      [null, null],
      [READY, null],
      [{ items: "M45" }, null],
    ] as const) {
      serve(answer(body));
      expect(await getImagingPlan()).toEqual(view);
    }
  });

  it("throws for a failed fetch, a body that is not JSON and any other status", async () => {
    for (const failure of [
      new Error("offline"),
      new Response("<!doctype html>", { status: 200 }),
      answer({ error: "down" }, 500),
      answer({ error: "an imaging plan is running: stop it first" }, 409),
    ]) {
      serve(failure);
      await expect(getImagingPlan()).rejects.toThrow();
    }
  });
});

describe("the writes", () => {
  it("send their method, route and body, and answer the view", async () => {
    const fetch = serve(answer(PLAN_READY));
    const calls = [
      await putImagingPlan([{ target: "M45", duration_s: 3600, keep_subs: true }]),
      await putImagingPlanRestAtEnd(false),
      await postImagingPlanStart(),
      await postImagingPlanStop(true),
    ];
    expect(calls).toEqual([PLAN_READY, PLAN_READY, PLAN_READY, PLAN_READY]);
    expect(fetch.mock.calls.map(([url, init]) => [String(url), init?.method, init?.body])).toEqual([
      ["/api/imaging/plan", "PUT", '{"items":[{"target":"M45","duration_s":3600,"keep_subs":true}]}'],
      ["/api/imaging/plan/rest_at_end", "PUT", '{"rest_at_end":false}'],
      ["/api/imaging/plan/start", "POST", "{}"],
      ["/api/imaging/plan/stop", "POST", '{"rest":true}'],
    ]);
  });

  it("answer null for an empty list and for a stop with no plan set", async () => {
    serve(answer(null));
    expect(await putImagingPlan([])).toBeNull();
    expect(await postImagingPlanStop(false)).toBeNull();
  });

  it("throw the console's words, or that no answer came", async () => {
    serve(answer({ error: "an imaging plan is running: stop it first" }, 409));
    await expect(putImagingPlan([])).rejects.toThrow("an imaging plan is running: stop it first");
    serve(new Error("offline"));
    await expect(postImagingPlanStart()).rejects.toThrow("The console did not answer. Try again.");
  });
});

describe("useImagingPlan", () => {
  it("serves nothing until its first answer, then reads every 5 s while the plan is not active", async () => {
    vi.useFakeTimers();
    const fetch = serve(answer(PLAN_READY));
    const { result } = renderHook(() => useImagingPlan());
    expect(result.current.served).toBe(false);
    await act(async () => {});
    expect(result.current).toMatchObject({ served: true, plan: PLAN_READY });
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(4999));
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("reads every second while the plan runs", async () => {
    vi.useFakeTimers();
    const fetch = serve(answer(PLAN_RUNNING));
    renderHook(() => useImagingPlan());
    await act(async () => {});
    const before = fetch.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(fetch.mock.calls.length - before).toBe(3);
  });

  it("serves no plan after an answer that says so, and keeps its last answer past a failed read", async () => {
    vi.useFakeTimers();
    serve(answer(PLAN_READY), new Error("offline"), answer({}, 404));
    const { result } = renderHook(() => useImagingPlan());
    await act(async () => {});
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(result.current).toMatchObject({ served: true, plan: PLAN_READY });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(result.current.served).toBe(false);
  });

  it("shows a write's answer at once and drops the answer of a read that began before it", async () => {
    vi.useFakeTimers();
    let late!: (response: Response) => void;
    const first = answer(PLAN_READY);
    const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      fetch.mock.calls.length === 1 ? first : new Promise<Response>((resolve) => (late = resolve)),
    );
    vi.stubGlobal("fetch", fetch);
    const { result } = renderHook(() => useImagingPlan());
    await act(async () => {});
    let read!: Promise<void>;
    act(() => {
      read = result.current.refresh();
    });
    act(() => result.current.show(PLAN_ONE));
    expect(result.current.plan).toEqual(PLAN_ONE);
    await act(async () => {
      late(answer({ ...PLAN_READY, items: [M45, M45] }));
      await read;
    });
    expect(result.current.plan).toEqual(PLAN_ONE);
  });
});
