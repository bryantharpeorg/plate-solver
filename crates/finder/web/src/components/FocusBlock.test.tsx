// The Focus block (033 US6). Oracle: the stated names, roles, words, requests and
// bars of US6-S1 to US6-S5, compared exactly; each size is the view's own, written
// to two decimals, and each percentage the scenario's worked example.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FocusStar, ImagingFocus, ImagingFocusAid, ImagingSettings, ImagingView } from "../api";
import { FocusBlock } from "./FocusBlock";
import { ImagingPage } from "./ImagingPage";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const STANDING =
  "A focus reading is the size of the stars in the focus region: smaller is sharper. The console judges it " +
  "against this camera's own focus record and never against a fixed number, because seeing, collimation and a " +
  "warm mirror enlarge stars too. Use a field of stars away from any bright nebula.";
const SPARSE = "Try a longer Focus frame time, or a field with more stars.";

const focus = (over: Partial<ImagingFocus> = {}): ImagingFocus => ({ unit: "arcsec", arcsec_per_px: 2.19, ...over });

const aid = (over: Partial<ImagingFocusAid> = {}): ImagingFocusAid => ({
  state: "running",
  check: false,
  since: 0,
  exposure_ms: 1000,
  readings: 9,
  found: false,
  history: [],
  ...over,
});

const view = (over: Partial<ImagingView> = {}): ImagingView => ({ state: "ready", focus: focus(), ...over });

const region = (over: Partial<NonNullable<ImagingFocus["region"]>> = {}): NonNullable<ImagingFocus["region"]> => ({
  col: 2,
  row: 0,
  x: 824,
  y: 0,
  width: 412,
  height: 274,
  source: "found",
  ...over,
});

// The running aid of US6-S3, with its region and record.
const S3_AID: Partial<ImagingFocusAid> = {
  last: { frame_id: 12, at: 2, state: "reading", value: 5.74, stars: 12 },
  median: { value: 5.7046, readings: 3 },
  best: 5.6512,
  trend: "better",
  verdict: "good",
  reference: { value: 5.7, of: "tonight" },
  history: [5.7, 5.74, 5.65],
};
const s3 = (aidOver: Partial<ImagingFocusAid> = {}, focusOver: Partial<ImagingFocus> = {}): ImagingFocus =>
  focus({
    region: region(),
    record: { tonight: { value: 5.7, at: 1 }, earlier: { value: 5.41, at: 0 } },
    aid: aid({ ...S3_AID, ...aidOver }),
    ...focusOver,
  });

const CAMERA = {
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
};

const settings = (roi: ImagingSettings["roi"]): ImagingSettings => ({
  exposure_ms: 1000,
  gain: 120,
  offset: 10,
  binning: 1,
  roi,
  cooler_on: false,
  set_temp_c: null,
  forward_kib_per_s: null,
  save_at_node: false,
});

const WHOLE = { x: 0, y: 0, width: 1236, height: 822 };

const open = (f: ImagingFocus, over: Partial<ImagingView> = {}) => {
  render(<FocusBlock view={view({ focus: f, ...over })} refresh={vi.fn()} />);
  return screen.getByRole("region", { name: "Focus" });
};

const statuses = (scope: HTMLElement) =>
  within(scope)
    .getAllByRole("status")
    .map((p) => p.textContent);
const alerts = (scope: HTMLElement) =>
  within(scope)
    .getAllByRole("alert")
    .map((p) => p.textContent);

describe("the Focus block on the Imaging page", () => {
  const page = (withFocus: boolean): ImagingView => ({
    state: "ready",
    camera: CAMERA,
    status: { temp_c: 20.0, cooler_power: 0.0, set_temp_c: null, exposing: false },
    settings: settings(WHOLE),
    frame: { id: 3, state: "saved", purpose: "frame", exposure_ms: 2000, file: "frames/2026-01-16/000003.fits" },
    ...(withFocus ? { focus: focus() } : {}),
  });

  it("US8-S1: opens Focus after Imaging frame with the standing words, frame time and one Focus button", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(page(true)))),
    );
    render(<ImagingPage night={false} onBack={() => {}} />);
    const frameRegion = await screen.findByRole("region", { name: "Imaging frame" });
    const row = within(screen.getByRole("list", { name: "Image tools" })).getByRole("button", {
      name: "Focus",
      expanded: false,
    });
    fireEvent.click(row);
    const focusRegion = within(row.closest("li")!).getByRole("region", { name: "Focus" });
    expect(Boolean(frameRegion.compareDocumentPosition(focusRegion) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(within(focusRegion).getByText(STANDING)).toBeTruthy();
    expect(within(focusRegion).queryByRole("combobox", { name: "Focus region" })).toBeNull();
    expect((within(focusRegion).getByRole("textbox", { name: "Focus frame time" }) as HTMLInputElement).value).toBe(
      "1000",
    );
    expect(within(focusRegion).getByRole("button", { name: "Focus" })).toBeTruthy();
    expect(within(focusRegion).queryByRole("button", { name: "Start focus aid" })).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Check focus" })).toBeNull();
    expect(within(focusRegion).queryByRole("status")).toBeNull();
    expect(within(focusRegion).queryByRole("alert")).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Stop focus aid" })).toBeNull();
  });

  it("shows no Focus region without a focus object", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(page(false)))),
    );
    render(<ImagingPage night={false} onBack={() => {}} />);
    await screen.findByRole("region", { name: "Imaging frame" });
    expect(screen.queryByRole("region", { name: "Focus" })).toBeNull();
    expect(
      within(screen.getByRole("list", { name: "Image tools" })).queryByRole("button", { name: "Focus" }),
    ).toBeNull();
  });
});

describe("the Focus block's requests", () => {
  // US8-S2's request bodies and refusal are exact oracles. Refresh must follow
  // each successful response, and never a refusal.
  it("US8-S2: follows a star at the entered frame time, refreshing only after success", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(view())));
    vi.stubGlobal("fetch", fetch);
    const refresh = vi.fn();
    const mounted = render(<FocusBlock view={view()} refresh={refresh} />);
    const block = within(screen.getByRole("region", { name: "Focus" }));
    fireEvent.click(block.getByRole("button", { name: "Focus" }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenNthCalledWith(1, "/api/imaging/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"exposure_ms":1000,"star":true}',
    });
    fireEvent.change(block.getByRole("textbox", { name: "Focus frame time" }), { target: { value: "2000" } });
    fireEvent.click(block.getByRole("button", { name: "Focus" }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenNthCalledWith(2, "/api/imaging/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"exposure_ms":2000,"star":true}',
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.invocationCallOrder[0]).toBeLessThan(refresh.mock.invocationCallOrder[0]!);
    expect(fetch.mock.invocationCallOrder[1]).toBeLessThan(refresh.mock.invocationCallOrder[1]!);
    mounted.unmount();
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ error: "this console has no imaging solver" }), { status: 409 }),
    );
    refresh.mockClear();
    render(<FocusBlock view={view()} refresh={refresh} />);
    const refused = within(screen.getByRole("region", { name: "Focus" }));
    fireEvent.click(refused.getByRole("button", { name: "Focus" }));
    expect((await refused.findByRole("alert")).textContent).toBe("this console has no imaging solver");
    expect(fetch).toHaveBeenLastCalledWith("/api/imaging/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"exposure_ms":1000,"star":true}',
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("stops the running aid with DELETE, hiding every idle control", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(view())));
    vi.stubGlobal("fetch", fetch);
    const refresh = vi.fn();
    render(
      <FocusBlock
        view={view({
          focus: focus({ aid: aid() }),
          camera: CAMERA,
          settings: settings({ x: 412, y: 274, width: 412, height: 274 }),
        })}
        refresh={refresh}
      />,
    );
    const focusRegion = screen.getByRole("region", { name: "Focus" });
    expect(within(focusRegion).getByRole("button", { name: "Stop focus aid" })).toBeTruthy();
    expect(within(focusRegion).queryByRole("combobox")).toBeNull();
    expect(within(focusRegion).queryByRole("textbox")).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Start focus aid" })).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Check focus" })).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Use the whole sensor" })).toBeNull();
    fireEvent.click(within(focusRegion).getByRole("button", { name: "Stop focus aid" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith("/api/imaging/focus", { method: "DELETE" });
  });
});

describe("the Focus block's reading", () => {
  it("shows the reading in the Display size, with the status, best, trend, turning line, verdict, record and region", () => {
    const focusRegion = open(s3());
    expect(within(focusRegion).getByText("Focus reading")).toBeTruthy();
    const reading = within(focusRegion).getByText("5.70″");
    expect(reading.className).toContain("text-[2.35rem]");
    expect(reading.className).toContain("sm:text-[2.75rem]");
    expect(statuses(focusRegion)).toContain("Median of the last 3 imaging frames · 12 stars");
    expect(within(focusRegion).getByText("Best so far 5.65″")).toBeTruthy();
    expect(within(focusRegion).getByText("Sharper than before the last change")).toBeTruthy();
    expect(
      within(focusRegion).getByText(
        "Turn the focuser one way until the reading has passed its lowest and risen again, then come back to the lowest.",
      ),
    ).toBeTruthy();
    expect(within(focusRegion).getByText("Within 10% of the focus record of 5.70″ tonight.")).toBeTruthy();
    expect(within(focusRegion).getByText("Focus record: 5.70″ tonight · 5.41″ on earlier nights.")).toBeTruthy();
    expect(
      within(focusRegion).getByText("Focus region: the top right tile, found from an imaging frame."),
    ).toBeTruthy();
  });

  it("reads a passed-through aid without the turning line", () => {
    const focusRegion = open(s3({ found: true }));
    expect(within(focusRegion).getByText("Passed through focus and came back to the best so far.")).toBeTruthy();
    expect(within(focusRegion).queryByText(/^Turn the focuser/)).toBeNull();
  });

  it.each([
    ["worse", "Softer than before the last change"],
    ["same", "About the same as before the last change"],
  ] as const)("reads the trend %s", (trend, line) => {
    const focusRegion = open(s3({ trend }));
    expect(within(focusRegion).getByText(line)).toBeTruthy();
  });

  it("shows no trend line without a trend", () => {
    const focusRegion = open(s3({ trend: undefined }));
    expect(within(focusRegion).queryByText(/before the last change/)).toBeNull();
  });

  it("counts the readings held while the median is not full", () => {
    const focusRegion = open(s3({ median: { value: 5.7046, readings: 2 } }));
    expect(statuses(focusRegion)).toContain("2 of 3 imaging frames since the last change · 12 stars");
  });

  it.each([
    ["slightly_soft", 6.5, "Slightly soft: 14% larger than the focus record of 5.70″ from earlier nights."],
    ["clearly_out", 7.68, "Clearly out: 35% larger than the focus record of 5.70″ from earlier nights."],
  ] as const)("reads the verdict %s against earlier nights", (verdict, value, line) => {
    const focusRegion = open(s3({ verdict, reference: { value: 5.7, of: "earlier" }, median: { value, readings: 3 } }));
    expect(within(focusRegion).getByText(line)).toBeTruthy();
  });

  it("reads the verdict no_record", () => {
    const focusRegion = open(s3({ verdict: "no_record", reference: undefined }));
    expect(
      within(focusRegion).getByText(
        "No focus record for this camera yet. Run the focus aid through focus to make one.",
      ),
    ).toBeTruthy();
  });

  it("reads sizes in sensor pixels without a scale", () => {
    const focusRegion = open(s3({}, { unit: "px", arcsec_per_px: undefined }));
    expect(within(focusRegion).getByText("5.70 px")).toBeTruthy();
    expect(within(focusRegion).getByText("Best so far 5.65 px")).toBeTruthy();
    expect(
      within(focusRegion).getByText(
        "No imaging scale is known yet, so sizes are in sensor pixels. Solve an imaging frame, or start the console with --focal-length-mm.",
      ),
    ).toBeTruthy();
  });

  it("reads a record of earlier nights alone", () => {
    const focusRegion = open(s3({}, { record: { earlier: { value: 5.41, at: 0 } } }));
    expect(within(focusRegion).getByText("Focus record: 5.41″ on earlier nights.")).toBeTruthy();
  });

  it("reads a region fixed by hand", () => {
    const focusRegion = open(s3({}, { region: region({ col: 1, row: 1, x: 412, y: 274, source: "fixed" }) }));
    expect(within(focusRegion).getByText("Focus region: the centre tile, set by hand.")).toBeTruthy();
  });

  it("reads a provisional region as that and never as found or set by hand", () => {
    const focusRegion = open(s3({}, { region: region({ col: 1, row: 1, x: 412, y: 274, source: "provisional" }) }));
    expect(
      within(focusRegion).getByText(
        "Focus region: the centre tile for now. The sharpest tile is found once the stars are small enough to measure.",
      ),
    ).toBeTruthy();
    expect(within(focusRegion).queryByText(/set by hand/)).toBeNull();
    expect(within(focusRegion).queryByText(/found from an imaging frame/)).toBeNull();
  });
});

// US8-S3. Oracle: the supplied view, exact story words, and 7.91 × 0.55
// = 4.3505 arcseconds, rounded to two decimals. Star sizes remain sensor pixels
// even when the focus reading and record use arcseconds.
const star = (over: Partial<FocusStar> = {}): FocusStar => ({
  window: { x: 576, y: 256, width: 256, height: 256 },
  x: 704,
  y: 384,
  frame_id: 12,
  last_px: 7.93,
  px: 7.91,
  held: 5,
  best_px: 7.85,
  passed: false,
  found: false,
  saturated: false,
  lost: 0,
  picks: 1,
  history: [8.3, 8.2, 8.1, 8.0, 7.98, 7.96, 7.94, 7.92, 7.9, 7.85, 7.89, 7.91],
  ...over,
});

describe("the focus star", () => {
  it("US8-S3: shows the star's size, scale, best and history and picks another star", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(view())));
    vi.stubGlobal("fetch", fetch);
    const refresh = vi.fn();
    render(
      <FocusBlock
        view={view({ focus: focus({ arcsec_per_px: 0.55, aid: aid({ stage: "fine", star: star() }) }) })}
        refresh={refresh}
      />,
    );
    const block = within(screen.getByRole("region", { name: "Focus" }));
    const size = block.getByText("7.91 px");
    expect(size.className).toContain("text-[2.35rem]");
    expect(size.className).toContain("sm:text-[2.75rem]");
    expect(block.getByText("4.35″")).toBeTruthy();
    expect(block.getAllByRole("status").map((p) => p.textContent)).toEqual([
      "The focus star · middle of the last 5 frames",
    ]);
    expect(block.getByText("Best so far 7.85 px")).toBeTruthy();
    expect(block.queryByText(/Measured on the frame's own samples/)).toBeNull();
    const chart = block.getByRole("img", { name: "Sizes of the focus star over the last 12 frames" });
    const lines = Array.from(chart.querySelectorAll("polyline"));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.getAttribute("points")!.trim().split(/\s+/)).toHaveLength(12);
    expect(lines[0]!.getAttribute("stroke")).toBe("currentColor");
    expect(lines[0]!.getAttribute("fill")).toBe("none");
    expect(block.getByText("Smallest 7.85 px · largest 8.30 px")).toBeTruthy();
    expect(block.getByRole("button", { name: "Stop focus aid" })).toBeTruthy();
    expect(block.queryByRole("button", { name: "Focus" })).toBeNull();
    expect(block.queryByText("Focus reading")).toBeNull();
    expect(block.queryByRole("alert")).toBeNull();
    fireEvent.click(block.getByRole("button", { name: "Pick another star" }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/imaging/focus/pick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(fetch.mock.invocationCallOrder[0]).toBeLessThan(refresh.mock.invocationCallOrder[0]!);
  });

  it("shows sensor pixels without a scale and the last 60 frames with a gap for a lost star", () => {
    const focusRegion = open(
      focus({
        unit: "px",
        arcsec_per_px: undefined,
        aid: aid({ stage: "fine", star: star({ history: [...Array.from({ length: 60 }, () => 8), null] }) }),
      }),
    );
    const block = within(focusRegion);
    expect(block.getByText("7.91 px")).toBeTruthy();
    expect(block.queryByText(/\d+\.\d{2}″/)).toBeNull();
    const chart = block.getByRole("img", { name: "Sizes of the focus star over the last 60 frames" });
    expect(chart.getAttribute("viewBox")).toBe("0 0 240 40");
    const lines = Array.from(chart.querySelectorAll("polyline"));
    expect(lines).toHaveLength(1);
    const points = lines[0]!.getAttribute("points")!.trim().split(/\s+/);
    expect(points).toHaveLength(59);
    expect(points[58]!.split(",")[0]).toBe("234");
    expect(chart.querySelectorAll("rect")).toHaveLength(0);
    for (const el of Array.from(focusRegion.querySelectorAll("*"))) {
      expect(el.getAttribute("style")).toBeNull();
      for (const attr of ["fill", "stroke"]) {
        const value = el.getAttribute(attr);
        if (value != null) expect(["currentColor", "none"]).toContain(value);
      }
    }
  });
});

// US9-S1/S2: exact story words and frame URLs are the oracle, with no tolerance.
// The newer, exposing view frame must never replace the star's measured frame.
describe("Rough and the focus star's states", () => {
  it.each(["starting", "finding", "running"] as const)(
    "US9-S1: shows Rough's whole frame and close-up, with no other status while %s",
    (state) => {
      const focusRegion = open(focus({ aid: aid({ state, stage: "rough", rough_frame: 31 }) }));
      const block = within(focusRegion);
      expect(statuses(focusRegion)).toEqual(["Rough focus: no star is small enough to measure yet."]);
      for (const [name, src] of [
        ["The whole imaging frame 31, binned", "/api/imaging/frames/31/preview.jpg"],
        ["The brightest spot of imaging frame 31, close up", "/api/imaging/frames/31/crop.jpg"],
      ]) {
        const image = block.getByRole("img", { name });
        expect(image.getAttribute("src")).toBe(src);
        expect(image.classList.contains("photo")).toBe(true);
      }
      expect(
        block.getByText(
          "Rough-focus on a bright star first: turn the focuser until the brightest spot is as small as you can make it. Focus moves on to the focus star's size by itself.",
        ),
      ).toBeTruthy();
      expect(block.getByRole("button", { name: "Stop focus aid" })).toBeTruthy();
      expect(block.queryByText(/\d+(?:\.\d+)? px/)).toBeNull();
      expect(block.queryByRole("button", { name: "Pick another star" })).toBeNull();
    },
  );

  it.each(["starting", "finding", "running"] as const)(
    "US9-S1: words the first Rough frame by stage while %s, before any star exists",
    (state) => {
      const focusRegion = open(focus({ aid: aid({ state, stage: "rough", readings: 0 }) }));
      const block = within(focusRegion);
      expect(statuses(focusRegion)).toEqual(["Picking the focus star on a whole imaging frame"]);
      expect(block.queryByRole("img")).toBeNull();
      expect(block.getByRole("button", { name: "Stop focus aid" })).toBeTruthy();
      expect(block.queryByRole("button", { name: "Pick another star" })).toBeNull();
      expect(block.queryByText(/\d+(?:\.\d+)? px/)).toBeNull();
    },
  );

  it("US9-S2: counts a partial five-frame middle and shows the star's measured window", () => {
    const focusRegion = open(focus({ aid: aid({ stage: "fine", star: star({ held: 3 }) }) }), {
      frame: { id: 13, state: "exposing", purpose: "focus", exposure_ms: 1000, width: 256, height: 256 },
    });
    const block = within(focusRegion);
    expect(statuses(focusRegion)).toEqual(["The focus star · middle of the last 3 of 5 frames"]);
    const image = block.getByRole("img", { name: "The focus star close up, imaging frame 12" });
    expect(image.tagName.toLowerCase()).toBe("svg");
    expect(image.classList.contains("photo")).toBe(true);
    expect(image.querySelector("image")?.getAttribute("href")).toBe("/api/imaging/frames/12/preview.jpg");
    expect(block.queryByRole("img", { name: /imaging frame 13/ })).toBeNull();
  });

  it.each([
    [{ passed: true }, "Rising again: you have passed the lowest. Come back to 7.85 px."],
    [{ found: true, passed: true }, "Passed through focus and came back to the best so far."],
    [{ saturated: true }, "The focus star is saturated: lower the gain or the Focus frame time, or pick another star."],
    [{ lost: 2 }, "The focus star is lost: 2 frames without it. After 3 Focus goes back to rough focus."],
  ] as const)("US9-S2: reads the star's state %j", (over, line) => {
    const block = within(open(focus({ aid: aid({ stage: "fine", star: star(over) }) })));
    expect(block.getByText(line, { exact: true })).toBeTruthy();
    if ("found" in over && over.found) expect(block.queryByText(/^Rising again:/)).toBeNull();
  });

  it("US9-S2: says when the field is being read with no star", () => {
    const block = within(open(focus({ aid: aid({ state: "finding", field: true }) })));
    expect(block.getByText("Reading the field: the focus region and the focus record", { exact: true })).toBeTruthy();
    expect(block.queryByRole("img", { name: /^The focus star close up/ })).toBeNull();
    expect(block.queryByRole("button", { name: "Pick another star" })).toBeNull();
  });
});

describe("the Focus block's states", () => {
  it.each([
    ["starting", "Starting the focus aid"],
    ["finding", "Finding the focus region on a full imaging frame"],
  ] as const)("reads the state %s", (state, line) => {
    const focusRegion = open(focus({ aid: aid({ state }) }));
    expect(statuses(focusRegion)).toContain(line);
    expect(within(focusRegion).getByRole("button", { name: "Stop focus aid" })).toBeTruthy();
  });

  it("waits for the first imaging frame", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          readings: 0,
          last: undefined,
          median: undefined,
          best: undefined,
          trend: undefined,
          verdict: undefined,
          reference: undefined,
        }),
      }),
    );
    expect(within(focusRegion).getByText("—")).toBeTruthy();
    expect(statuses(focusRegion)).toContain("Waiting for the first imaging frame");
  });

  it("reads a settling frame", () => {
    const focusRegion = open(focus({ aid: aid({ last: { frame_id: 12, at: 2, state: "settling" } }) }));
    expect(within(focusRegion).getByText("—")).toBeTruthy();
    expect(statuses(focusRegion)).toContain("Settling after a change");
  });

  it("reads a frame with too few stars, with the cure and the verdict", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          last: { frame_id: 12, at: 2, state: "too_few_stars", stars: 2 },
          verdict: "unmeasurable",
        }),
      }),
    );
    expect(statuses(focusRegion)).toContain("Not measurable: 2 stars in the focus region, and 5 are needed");
    expect(within(focusRegion).getByText(SPARSE)).toBeTruthy();
    expect(within(focusRegion).getByText("Not measurable: too few stars in the focus region.")).toBeTruthy();
  });

  it("reads a far-out frame, with the rough size and the verdict", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          last: { frame_id: 12, at: 2, state: "far_out", value: 22.3, stars: 9 },
          verdict: "clearly_out",
        }),
      }),
    );
    expect(statuses(focusRegion)).toContain("Far out of focus: stars about 22.30″ across");
    expect(within(focusRegion).getByText("Clearly out: the stars are too large to measure.")).toBeTruthy();
  });

  it("US8-S4: reads an aid stopped by hand, with the Focus button", () => {
    const focusRegion = open(focus({ aid: aid({ state: "ended", ended_reason: "stopped" }) }));
    expect(statuses(focusRegion)).toContain("Focus aid stopped.");
    expect(within(focusRegion).getByRole("button", { name: "Focus" })).toBeTruthy();
  });

  it("US8-S4: ends a field read with its verdict, record, region and the Focus button", () => {
    const focusRegion = open(s3({ state: "ended", ended_reason: "done", field: true }));
    const block = within(focusRegion);
    expect(statuses(focusRegion)).toContain("Focusing ended: the field was read once.");
    expect(block.getByText("Within 10% of the focus record of 5.70″ tonight.")).toBeTruthy();
    expect(block.getByText("Focus record: 5.70″ tonight · 5.41″ on earlier nights.")).toBeTruthy();
    expect(block.getByText("Focus region: the top right tile, found from an imaging frame.")).toBeTruthy();
    expect(block.getByRole("button", { name: "Focus" })).toBeTruthy();
    expect(block.queryByText("Focus check done.")).toBeNull();
    expect(block.queryByRole("button", { name: "Pick another star" })).toBeNull();
  });

  it("US8-S4: shows a sparse field's whole-frame reading in pixels, with nothing kept", () => {
    const focusRegion = open(
      focus({ aid: aid({ state: "ended", ended_reason: "done", field: true, whole: { px: 15.6, stars: 11 } }) }),
    );
    const block = within(focusRegion);
    expect(statuses(focusRegion)).toContain("Focusing ended: the field was read once.");
    expect(
      block.getByText(
        "Whole frame: 15.60 px over 11 stars. No ninth of the field had five stars, so no focus region or record was kept.",
      ),
    ).toBeTruthy();
    expect(block.getByRole("button", { name: "Focus" })).toBeTruthy();
    expect(block.queryByText(/^Focus record:/)).toBeNull();
    expect(block.queryByText(/^Focus region:/)).toBeNull();
  });

  it("reads a finished check, with its verdict and no turning line", () => {
    const focusRegion = open(s3({ state: "ended", ended_reason: "done" }));
    expect(statuses(focusRegion)).toContain("Focus check done.");
    expect(within(focusRegion).getByText("Within 10% of the focus record of 5.70″ tonight.")).toBeTruthy();
    expect(within(focusRegion).queryByText(/^Turn the focuser/)).toBeNull();
  });

  it("reads a finished check that did not settle", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          state: "ended",
          ended_reason: "done",
          verdict: "unmeasurable",
          last: { frame_id: 12, at: 2, state: "reading", value: 5.74, stars: 12 },
        }),
      }),
    );
    expect(within(focusRegion).getByText("Not measurable: the reading did not settle.")).toBeTruthy();
  });

  it("reads a failed aid as an alert, without the sparse-field line", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          state: "ended",
          ended_reason: "failed",
          error: "the imaging solver gave no answer within 30 s",
        }),
      }),
    );
    expect(alerts(focusRegion)).toContain("Focus aid stopped: the imaging solver gave no answer within 30 s.");
    expect(within(focusRegion).queryByText(SPARSE)).toBeNull();
  });

  it("reads a failure to put the settings back as a second alert", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          state: "ended",
          ended_reason: "failed",
          error: "the imaging solver gave no answer within 30 s",
          restore_error: "the scope node is not connected",
        }),
      }),
    );
    expect(alerts(focusRegion)).toEqual([
      "Focus aid stopped: the imaging solver gave no answer within 30 s.",
      "The camera's settings were not put back: the scope node is not connected.",
    ]);
  });

  it("reads a no_region ending, with the sparse-field line", () => {
    const focusRegion = open(
      focus({
        aid: aid({
          state: "ended",
          ended_reason: "no_region",
          error: "no tile of the imaging frame had five stars to measure",
        }),
      }),
    );
    expect(alerts(focusRegion)).toContain("Focus aid stopped: no tile of the imaging frame had five stars to measure.");
    expect(within(focusRegion).getByText(SPARSE)).toBeTruthy();
  });

  it("offers the whole sensor while idle on a region of it", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(view())));
    vi.stubGlobal("fetch", fetch);
    const refresh = vi.fn();
    render(
      <FocusBlock
        view={view({ camera: CAMERA, settings: settings({ x: 412, y: 274, width: 412, height: 274 }) })}
        refresh={refresh}
      />,
    );
    const focusRegion = screen.getByRole("region", { name: "Focus" });
    expect(within(focusRegion).getByText("The camera is reading a region of its sensor.")).toBeTruthy();
    fireEvent.click(within(focusRegion).getByRole("button", { name: "Use the whole sensor" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith("/api/imaging/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"roi":null}',
    });
  });

  it("offers the whole sensor only while the region is not the whole sensor", () => {
    const focusRegion = open(focus(), { camera: CAMERA, settings: settings(WHOLE) });
    expect(within(focusRegion).queryByText("The camera is reading a region of its sensor.")).toBeNull();
    expect(within(focusRegion).queryByRole("button", { name: "Use the whole sensor" })).toBeNull();
  });
});

describe("the Focus block's history", () => {
  it("draws one currentColor bar a measured frame, 36 units tall at the largest", () => {
    const focusRegion = open(focus({ aid: aid({ history: [2, 4, null, 3] }) }));
    const chart = within(focusRegion).getByRole("img", { name: "Focus readings of the last 4 imaging frames" });
    expect(chart.getAttribute("data-focus-history")).not.toBeNull();
    expect(chart.getAttribute("viewBox")).toBe("0 0 16 40");
    expect(chart.getAttribute("height")).toBe("40");
    const bars = Array.from(chart.querySelectorAll("rect"));
    expect(bars.map((b) => b.getAttribute("x"))).toEqual(["0", "4", "12"]);
    expect(bars.map((b) => b.getAttribute("height"))).toEqual(["18.0", "36.0", "27.0"]);
    expect(bars.map((b) => b.getAttribute("y"))).toEqual(["22.0", "4.0", "13.0"]);
    expect(bars.every((b) => b.getAttribute("fill") === "currentColor")).toBe(true);
  });

  it("holds the last 60 of a longer history", () => {
    const focusRegion = open(focus({ aid: aid({ history: Array.from({ length: 70 }, (_, i) => i + 1) }) }));
    const chart = within(focusRegion).getByRole("img", { name: "Focus readings of the last 60 imaging frames" });
    expect(chart.querySelectorAll("rect")).toHaveLength(60);
  });

  it("sets no style and no fill or stroke but currentColor or none", () => {
    const focusRegion = open(focus({ aid: aid({ history: [2, 4, null, 3] }) }));
    for (const el of Array.from(focusRegion.querySelectorAll("*"))) {
      expect(el.getAttribute("style")).toBeNull();
      for (const attr of ["fill", "stroke"]) {
        const value = el.getAttribute(attr);
        if (value != null) expect(["currentColor", "none"]).toContain(value);
      }
    }
  });
});
