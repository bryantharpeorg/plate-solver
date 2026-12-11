// 075 US6 (US6-S1 to S4, S6). Oracles: the close-up's sensor rectangle and
// whole-number zoom, FR-031's marks worked from the stated history, the tile's
// literal words, Start's exact requests, and the design's required words.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FocusStar, ImagingCameraInfo, ImagingFocus, ImagingFocusAid, ImagingView } from "../api";
import { I, paired, rig } from "../test/frame";
import { readWebFile } from "../test/files";
import { FocusBlock } from "./FocusBlock";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const CAMERA: ImagingCameraInfo = {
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

const focus = (over: Partial<ImagingFocus> = {}): ImagingFocus => ({ unit: "px", ...over });

const aid = (over: Partial<ImagingFocusAid> = {}): ImagingFocusAid => ({
  state: "running",
  check: false,
  since: 0,
  exposure_ms: 1000,
  readings: 5,
  found: false,
  history: [],
  ...over,
});

// The star of US6-S1: window x 576, y 256, 256 × 256, at x 704, y 384, frame 12.
const star = (over: Partial<FocusStar> = {}): FocusStar => ({
  window: { x: 576, y: 256, width: 256, height: 256 },
  x: 704,
  y: 384,
  frame_id: 12,
  px: 7.91,
  held: 5,
  best_px: 7.85,
  passed: false,
  found: false,
  saturated: false,
  lost: 0,
  picks: 1,
  history: [],
  ...over,
});

function open(f: ImagingFocus, camera: ImagingCameraInfo | undefined = CAMERA) {
  const view: ImagingView = { state: "ready", camera, focus: f };
  const rendered = render(<FocusBlock view={view} refresh={vi.fn()} />);
  return { ...rendered, block: within(screen.getByRole("region", { name: "Focus" })) };
}

describe("the focus star's close-up", () => {
  it("US6-S1: centres the star at a crisp whole-number zoom of its frame", () => {
    const { block, rerender } = open(focus({ aid: aid({ stage: "fine", star: star({ px: 7.91 }) }) }));
    const image = block.getByRole("img", { name: "The focus star close up, imaging frame 12" });
    expect(image.tagName.toLowerCase()).toBe("svg");
    expect(image.classList.contains("photo")).toBe(true);
    expect(image.classList.contains("[image-rendering:pixelated]")).toBe(true);
    expect(image.getAttribute("viewBox")).toBe("680 360 48 48");
    expect(image.getAttribute("width")).toBe("240");
    expect(image.getAttribute("height")).toBe("240");
    const samples = image.querySelectorAll("image");
    expect(samples).toHaveLength(1);
    expect(samples[0]!.getAttribute("href")).toBe("/api/imaging/frames/12/preview.jpg");
    expect(samples[0]!.getAttribute("x")).toBe("576");
    expect(samples[0]!.getAttribute("y")).toBe("256");
    expect(samples[0]!.getAttribute("width")).toBe("256");
    expect(samples[0]!.getAttribute("height")).toBe("256");
    expect(samples[0]!.getAttribute("preserveAspectRatio")).toBe("none");
    expect(block.getByRole("status").textContent).toBe("The focus star · middle of the last 5 frames");
    expect(block.queryByRole("img", { name: "The focus star's window, imaging frame 12" })).toBeNull();
    expect(block.queryByText(/Measured on the frame's own samples/)).toBeNull();
    for (const el of Array.from(screen.getByRole("region", { name: "Focus" }).querySelectorAll("*"))) {
      expect(el.getAttribute("style")).toBeNull();
    }

    rerender(
      <FocusBlock
        view={{
          state: "ready",
          camera: CAMERA,
          focus: focus({ aid: aid({ stage: "fine", star: star({ px: 60 }) }) }),
        }}
        refresh={vi.fn()}
      />,
    );
    const large = block.getByRole("img", { name: "The focus star close up, imaging frame 12" });
    expect(large.getAttribute("viewBox")).toBe("576 256 256 256");
    expect(large.getAttribute("width")).toBe("128");
    expect(large.getAttribute("height")).toBe("128");
    expect(large.querySelector("image")!.getAttribute("href")).toBe("/api/imaging/frames/12/preview.jpg");

    rerender(
      <FocusBlock
        view={{
          state: "ready",
          camera: { ...CAMERA, bayer: null },
          focus: focus({ aid: aid({ stage: "fine", star: star({ px: 20 }) }) }),
        }}
        refresh={vi.fn()}
      />,
    );
    const mono = block.getByRole("img", { name: "The focus star close up, imaging frame 12" });
    expect(mono.getAttribute("viewBox")).toBe("644 324 120 120");
    expect(mono.getAttribute("width")).toBe("240");
    expect(mono.getAttribute("height")).toBe("240");
    expect(mono.querySelector("image")!.getAttribute("href")).toBe("/api/imaging/frames/12/preview.jpg");
  });

  it("US6-S2: draws the history as a line, the lone frames and the smallest marked", () => {
    open(
      focus({
        aid: aid({
          stage: "fine",
          star: star({ history: [8.3, 8.2, null, 8.0, 7.9, null, 8.1] }),
        }),
      }),
    );
    const chart = screen.getByRole("img", { name: "Sizes of the focus star over the last 7 frames" });
    expect(chart.getAttribute("viewBox")).toBe("0 0 28 40");
    expect(chart.querySelectorAll("rect")).toHaveLength(0);
    const lines = Array.from(chart.querySelectorAll("polyline"));
    expect(lines.map((line) => line.getAttribute("points"))).toEqual(["2,20.6 6,24.4", "14,32.1 18,36.0"]);
    expect(lines.every((line) => line.getAttribute("stroke") === "currentColor")).toBe(true);
    expect(lines.every((line) => line.getAttribute("fill") === "none")).toBe(true);
    const marks = Array.from(chart.querySelectorAll("line"));
    expect(marks.map((line) => ["x1", "y1", "x2", "y2"].map((attribute) => line.getAttribute(attribute)))).toEqual([
      ["25", "28.3", "27", "28.3"],
      ["18", "32", "18", "40"],
    ]);
    for (const mark of [...lines, ...marks]) expect(mark.getAttribute("stroke")).toBe("currentColor");
    expect(screen.getByText("Smallest 7.90 px · largest 8.30 px")).toBeTruthy();
  });

  it("US6-S3: names the one-off tile in place of the kept region's line", () => {
    const kept = {
      col: 0,
      row: 0,
      x: 0,
      y: 0,
      width: 412,
      height: 274,
      source: "found" as const,
    };
    const { rerender } = open(focus({ region: kept, aid: aid({ tile: { col: 2, row: 2 } }) }));
    expect(
      screen.getByText("Reading the bottom right tile once; the focus region stays the top left tile."),
    ).toBeTruthy();
    expect(screen.queryByText("Focus region: the top left tile, found from an imaging frame.")).toBeNull();

    rerender(
      <FocusBlock
        view={{ state: "ready", camera: CAMERA, focus: focus({ aid: aid({ tile: { col: 2, row: 2 } }) }) }}
        refresh={vi.fn()}
      />,
    );
    expect(screen.getByText("Reading the bottom right tile once.")).toBeTruthy();
  });
});

// Start's foot rig, as StartSwitch.test.tsx builds it.
function requests(api: ReturnType<typeof rig>) {
  return api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/setup") || url === "/api/model/reset");
}
async function press(name: string, scope: Pick<typeof screen, "getByRole"> = screen) {
  await act(async () => fireEvent.click(scope.getByRole("button", { name })));
}
const write = (method: string, body: unknown) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

describe("Start's changed optics reset", () => {
  it("US6-S4: posts what optics and reads the setup again", async () => {
    const optics = {
      what: "optics",
      name: "I changed the optics",
      clears:
        "Re-opens the focus and line-up steps, sets aside their kept results, and forgets tonight's focus record and the imaging scale.",
    };
    const setup = structuredClone(I);
    setup.setup.resets = [optics];
    const api = rig("/start", { session: paired, setup });
    await act(async () => {});
    const foot = within(screen.getByRole("navigation", { name: "Start's foot" }));
    await press("More", foot);
    await press("I changed the optics", foot);
    expect(requests(api).slice(-2)).toEqual([["/api/setup/reset", write("POST", { what: "optics" })], ["/api/setup"]]);
    expect(foot.getByRole("status").textContent).toBe("Done: I changed the optics.");
    api.unmount();
  });
});

describe("the design's Focus block", () => {
  it("US6-S6: describes the close-up and the history line", () => {
    const design = readWebFile("../../../DESIGN.md");
    const paragraph = design.split(/\n\s*\n/).find((part) => part.startsWith("### Focus block")) ?? "";
    expect(paragraph).toContain("a close-up of the focus star at a whole-number zoom");
    expect(paragraph).toContain("a history line from its smallest to its largest size");
    expect(paragraph).not.toContain("ink bars");
    const system = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string; description: string }[];
    };
    const focus = system.components.find((component) => component.name === "Focus block");
    expect(focus).toBeDefined();
    expect(focus!.description).toContain("close-up");
    expect(focus!.description).toContain("history line");
  });
});
