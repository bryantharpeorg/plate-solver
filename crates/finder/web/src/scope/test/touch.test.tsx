// Out of touch with the telescope: what is lost on the way, and what is said about it.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Safe } from "../look/Safe";
import { read } from "../place";
import { button, Feed, fresh, headline, later, night, open, serve, stop, stoppedOnTheWay, tap } from "./page";

fresh();

describe("out of touch", () => {
  it("gives up an order that was never answered, with everything that was to follow it", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    let answer = () => {};
    const slow = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      String(input) === "/api/goto"
        ? new Promise<Response>((done) => (answer = () => done(new Response("{}"))))
        : slow(input, init),
    );
    await tap("Carry on to M42");
    expect(stop()).not.toBeNull();
    at.down = true;
    await waitFor(() => expect(headline()).toBe("Can't reach the telescope"), { timeout: 6000 });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/didn't answer/), { timeout: 2000 });
    // Back in reach, the first half goes through after all. The second is not given: nobody is waiting for it now.
    at.down = false;
    await act(async () => answer());
    await waitFor(() => expect(headline()).not.toBe("Can't reach the telescope"), { timeout: 4000 });
    expect(at.told.filter((t) => t.startsWith("POST /api/track"))).toEqual([]);
  });
});

describe("a phone in a pocket", () => {
  const hide = async (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  };
  afterAll(() => void Reflect.deleteProperty(document, "hidden"));

  it("is sent no pictures, and has them again when it comes out", async () => {
    await open(night("there"));
    expect(Feed.open).toBe(1);
    await hide(true);
    expect(Feed.open).toBe(0);
    await hide(false);
    expect(Feed.open).toBe(1);
  });

  it("is sent none either once the finder's view has left the screen", async () => {
    await open(night("focused"));
    await tap("Start");
    expect(Feed.open).toBe(1);
    await tap("Choose");
    await waitFor(() => expect(Feed.open).toBe(0), { timeout: 5000 });
  });
});

describe("a page that has been closed", () => {
  it("asks the console for nothing more", async () => {
    await open(night("there"));
    const ask = vi.fn(fetch);
    vi.stubGlobal("fetch", ask);
    await waitFor(() => expect(ask).toHaveBeenCalled());
    cleanup();
    // What it had asked by then may still be answered. No answer leads to another question.
    ask.mockClear();
    await later(2500);
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("when the page itself fails", () => {
  it("opens from an address that was cut short", () => {
    expect(read("#choose/%")).toEqual({ stage: "choose", target: null });
    expect(read("#choose/M42%2")).toEqual({ stage: "choose", target: null });
    expect(read("#choose/NGC%20281")).toEqual({ stage: "choose", target: "NGC 281" });
  });

  it("can still stop the telescope", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const at = serve(night("going"));
    at.answer["POST /api/stop"] = () => ({ stopped: true, acknowledged: false });
    const Broken = (): never => {
      throw new Error("a screen failed");
    };
    await act(
      async () =>
        void render(
          <Safe>
            <Broken />
          </Safe>,
        ),
    );
    expect(button("Open it again")).toBeTruthy();
    await tap("Stop the telescope");
    expect(at.told).toEqual(["POST /api/stop"]);
    expect(screen.getByRole("status").textContent).toMatch(/didn't confirm/);
  });
});
