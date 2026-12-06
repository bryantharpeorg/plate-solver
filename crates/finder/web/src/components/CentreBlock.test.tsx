// The Centre block on the Imaging page (057 US6, FR-014 to FR-016). Oracles: the wire answers
// and the words the scenarios write out exactly, and the recorded session `tracking`
// (session-track.ts), which no page code produces. The page rig's view is the simulated
// imaging camera as the console relays it, as in ImagingPage.test.tsx and NudgeBlock.test.tsx.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImagingFrame, ImagingSolve, ImagingView, ObservingSession } from "../api";
import recorded from "../test/fixtures/session-track";
import { CentreBlock } from "./CentreBlock";
import { ImagingPage } from "./ImagingPage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const session = (name: keyof typeof recorded) => recorded[name] as ObservingSession;
const tracking = session("tracking");
const block = () => screen.getByRole("region", { name: "Centre" });
const status = () => within(block()).getByRole("status").textContent;
const button = (name: string) => within(block()).getByRole("button", { name }) as HTMLButtonElement;
const CENTRE = "/api/imaging/centre";
const POST_HEADERS = { method: "POST", headers: { "Content-Type": "application/json" } };

const READY: ImagingView = {
  state: "ready",
  camera: {
    model: "simulated imaging camera",
    serial: "SIM-0001",
    width: 1236,
    height: 822,
    pixel_um: 19.12,
    bits: 16,
    bayer: "RGGB",
    exposure_ms: { min: 1, max: 3600000 },
    gain: { min: 0, max: 300 },
    offset: { min: 0, max: 100 },
    binnings: [1, 2],
    cooler: true,
  },
  status: { temp_c: 20.0, cooler_power: 0.0, set_temp_c: null, exposing: false },
  settings: {
    exposure_ms: 1000,
    gain: 120,
    offset: 10,
    binning: 1,
    roi: { x: 0, y: 0, width: 1236, height: 822 },
    cooler_on: false,
    set_temp_c: null,
    forward_kib_per_s: null,
    save_at_node: false,
  },
};

/** The latest frame, saved and carrying the size the imaging view serves. */
const FRAME: ImagingFrame = { id: 3, state: "saved", purpose: "frame", exposure_ms: 2000, width: 1236, height: 822 };

const solve = (frame_id: number): ImagingSolve => ({
  frame_id,
  state: "solved",
  requested_at: 1,
  solver: "tetra3",
  hint: { source: "none", radius_deg: 2 },
  ra_deg: 83.8,
  dec_deg: -5.4,
  up_east_of_north_deg: 0,
  arcsec_per_px: 2.1,
  stars: 40,
});

/** The page rig's view with frame 3 saved and solved by the latest solve, or by frame `solved`. */
const solvedView = (solved = 3): ImagingView => ({ ...READY, frame: FRAME, solve: solve(solved) });

/** The same rect a layout would give: left 10, top 20, 618 × 411 CSS pixels. */
function laidOut(element: HTMLElement, left: number, top: number, width: number, height: number) {
  return vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

describe("the Centre block's button (US6-S1)", () => {
  it("posts an empty centre and reads its status through the session's step", async () => {
    const fetch = vi.fn(
      async () => new Response(JSON.stringify({ frame_id: 3, offset_arcsec: 386.6, moved: "track" })),
    );
    vi.stubGlobal("fetch", fetch);
    const changed = vi.fn();
    const { rerender } = render(<CentreBlock view={solvedView()} session={tracking} onChange={changed} />);
    fireEvent.click(button("Centre M42"));
    await waitFor(() => expect(status()).toBe("Centring M42: 387″ from the centre…"));
    expect(changed).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(CENTRE, { ...POST_HEADERS, body: "{}" });

    const reading = (axis_move?: { state: string; tool: string; reason?: string }) => (
      <CentreBlock view={solvedView()} session={{ ...tracking, axis_move }} onChange={changed} />
    );
    rerender(reading());
    expect(status()).toBe("Centring M42: 387″ from the centre…");
    rerender(reading({ state: "moving", tool: "centre" }));
    expect(status()).toBe("Centring M42: 387″ from the centre…");
    rerender(reading({ state: "done", tool: "centre" }));
    expect(status()).toBe("Centred M42 · Track holds it. Take another imaging frame to check.");

    fireEvent.click(button("Centre M42"));
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(status()).toBe("Centring M42: 387″ from the centre…"));
    rerender(reading({ state: "moving", tool: "centre" }));
    expect(status()).toBe("Centring M42: 387″ from the centre…");
    rerender(reading({ state: "halted", tool: "centre", reason: "stopped" }));
    expect(status()).toBe("Centring stopped: stopped");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("the Centre block's picture (US6-S2)", () => {
  it("posts the tapped pixel, scaled to the frame's size, and reads its status", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ frame_id: 3, offset_arcsec: 834, moved: "track" })));
    vi.stubGlobal("fetch", fetch);
    render(<CentreBlock view={solvedView()} session={tracking} />);
    const picture = screen.getByRole("img", { name: "Solved imaging frame 3: tap a point to centre it" });
    expect(picture.getAttribute("src")).toBe("/api/imaging/frames/3/preview.jpg");
    laidOut(picture, 10, 20, 618, 411);
    fireEvent.click(picture, { clientX: 319, clientY: 122.75 });
    await waitFor(() => expect(status()).toBe("Centring the tapped point: 13.9′ from the centre…"));
    expect(fetch).toHaveBeenCalledWith(CENTRE, { ...POST_HEADERS, body: '{"frame_id":3,"x":618,"y":205.5}' });
  });
});

describe("the Centre block's refusals and parts (US6-S3)", () => {
  it("shows a refusal in the alert with no status, then drops what cannot centre", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response(JSON.stringify({ error: "Track is off: turn Track on to centre" }), { status: 409 }),
      ),
    );
    const { rerender } = render(<CentreBlock view={solvedView()} session={tracking} />);
    fireEvent.click(button("Centre M42"));
    await waitFor(() =>
      expect(within(block()).getByRole("alert").textContent).toBe("Track is off: turn Track on to centre"),
    );
    expect(within(block()).queryByRole("status")).toBeNull();

    rerender(<CentreBlock view={solvedView(2)} session={tracking} />);
    expect(button("Centre M42").disabled).toBe(true);
    expect(within(block()).queryByRole("img")).toBeNull();

    rerender(<CentreBlock view={solvedView()} session={{ ...tracking, target: null }} />);
    expect(within(block()).queryByRole("button")).toBeNull();
    expect(within(block()).getByRole("img", { name: "Solved imaging frame 3: tap a point to centre it" })).toBeTruthy();
  });
});

describe("the Centre block on the Imaging page (US6-S4)", () => {
  it("opens in its row and holds the button", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(solvedView()))),
    );
    render(<ImagingPage night={false} onBack={() => {}} session={tracking} />);
    const row = within(await screen.findByRole("list", { name: "Image tools" })).getByRole("button", {
      name: "Centre",
      expanded: false,
    });
    fireEvent.click(row);
    const centre = within(row.closest("li")!).getByRole("region", { name: "Centre" });
    expect(within(centre).getByRole("button", { name: "Centre M42" })).toBeTruthy();
  });
});
