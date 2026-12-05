// Oracles: US1-S1–S4's words and order (exact); saved ORION2/ROOF reports.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ORION2, ROOF } from "../test/fixtures";
import { K, live, LiveSource, observe, SAMPLES } from "../test/observe";
import { TestingSection } from "./TestingSection";
import { ChartHeader } from "./ChartHeader";
import { SampleGrid } from "./FramePicker";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const testing = () => screen.getByRole("region", { name: "Testing" });
const before = (a: Element, b: Element) =>
  expect(Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US1-S1: ends Tools with the testing controls, sample grid and database line", async () => {
  observe(K, { "/api/samples": () => SAMPLES }, "/tools");
  await settle();
  expect(screen.getByRole("heading", { name: "Tools", level: 1 })).toBeTruthy();
  const region = testing();
  const section = within(region);
  before(screen.getByRole("region", { name: "Focus a camera" }), region);
  expect(section.getByRole("heading", { name: "Testing", level: 2 })).toBeTruthy();
  expect(
    section.getByText(
      "Solve a sample frame or a picture of your own and chart it, to test the solver without the telescope.",
    ),
  ).toBeTruthy();
  expect(section.getByRole("button", { name: "Chart the Orion sample" })).toBeTruthy();
  expect(section.getByRole("button", { name: "Open your own frame" })).toBeTruthy();
  before(
    section.getByRole("heading", { name: "Sample frames", level: 3 }),
    section.getByRole("button", { name: "Orion2" }),
  );
  const health = section.getByText("Database: fixture, 1 stars, fields 10–30° · finder test");
  expect(region.lastElementChild).toBe(health);
  expect(screen.queryByRole("img", { name: /^Chart of/ })).toBeNull();
});

it("US1-S2: charts the Orion sample inside Testing and stays on Tools", async () => {
  const { requests } = observe(K, { "/api/solve": () => ORION2, "/api/samples": () => SAMPLES }, "/tools");
  await settle();
  fireEvent.click(within(testing()).getByRole("button", { name: "Chart the Orion sample" }));
  await settle();
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/solve")).toBe(true);
  const section = within(testing());
  const heading = section.getByRole("heading", { name: "Orion", level: 3 });
  const chart = section.getByRole("img", { name: "Chart of orion2.jpg with the solution drawn on it" });
  const field = section.getByRole("heading", { name: "In the field" });
  expect(section.getByRole("group", { name: "Show on the chart" })).toBeTruthy();
  expect(section.getByRole("button", { name: "Choose another frame" })).toBeTruthy();
  before(heading, chart);
  before(chart, field);
  before(field, section.getByRole("heading", { name: "Sample frames", level: 3 }));
  expect(window.location.pathname).toBe("/tools");
  expect(screen.getAllByRole("heading", { name: "Orion" })).toEqual([heading]);
  expect(JSON.parse(localStorage.getItem("finder.frame")!)).toBe("orion2.jpg");
  fireEvent.click(section.getByRole("button", { name: "Choose another frame" }));
  expect(screen.getByRole("dialog", { name: "Choose a frame" }).hasAttribute("open")).toBe(true);
});

it("US1-S3: opens the picker and retries an uploaded no-match frame at 5σ", async () => {
  URL.createObjectURL = vi.fn(() => "blob:frame");
  URL.revokeObjectURL = vi.fn();
  let solves = 0;
  const { requests } = observe(K, { "/api/solve": () => (++solves === 1 ? ROOF : ORION2) }, "/tools");
  await settle();
  fireEvent.click(within(testing()).getByRole("button", { name: "Open your own frame" }));
  const dialog = screen.getByRole("dialog", { name: "Choose a frame" });
  expect(dialog.hasAttribute("open")).toBe(true);
  fireEvent.change(dialog.querySelector('input[type="file"]')!, {
    target: { files: [new File(["frame"], "frame.jpg", { type: "image/jpeg" })] },
  });
  await settle();
  const section = within(testing());
  expect(section.getByRole("heading", { name: "No match", level: 3 })).toBeTruthy();
  fireEvent.click(section.getByRole("button", { name: "Try again at 5σ" }));
  await settle();
  const posts = requests.filter((r) => r.method === "POST" && r.url === "/api/solve");
  expect((posts[1]!.body as FormData).get("sigma")).toBe("5");
  expect(section.getByRole("heading", { name: "Orion", level: 3 })).toBeTruthy();
});

it("US1-S4: keeps the solve error and its retry inside Testing", async () => {
  observe(K, { "/api/solve": () => new Response(JSON.stringify({ error: "no stars" }), { status: 500 }) }, "/tools");
  await settle();
  fireEvent.click(within(testing()).getByRole("button", { name: "Chart the Orion sample" }));
  await settle();
  const alert = within(testing()).getByRole("alert");
  expect(within(alert).getByText("That frame did not go through.")).toBeTruthy();
  expect(within(alert).getByText("no stars")).toBeTruthy();
  expect(within(alert).getByRole("button", { name: "Try again" })).toBeTruthy();
});

it("FR-001–FR-002: solves the grid's sample and keeps Testing's chart through a live report", async () => {
  const { requests } = observe(K, { "/api/solve": () => ORION2, "/api/samples": () => SAMPLES }, "/tools");
  await settle();
  const section = within(testing());
  fireEvent.click(section.getByRole("button", { name: "Orion2" }));
  await settle();
  const post = requests.find((r) => r.method === "POST" && r.url === "/api/solve")!;
  expect((post.body as FormData).get("sample")).toBe("orion2.jpg");
  await act(async () => LiveSource.made[0]!.emit(live(K)));
  await settle();
  expect(section.getByRole("heading", { name: "Orion", level: 3 })).toBeTruthy();
  expect(section.getByRole("img", { name: "Chart of orion2.jpg with the solution drawn on it" })).toBeTruthy();
  expect(window.location.pathname).toBe("/tools");
  const modal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  fireEvent.click(section.getByRole("button", { name: "Choose another frame" }));
  expect(screen.getByRole("dialog", { name: "Choose a frame" }).hasAttribute("open")).toBe(true);
  expect(modal).not.toHaveBeenCalled();
});

it.each(["junk", "http failure", "network failure"])(
  "FR-001: omits sample and database reads that answer %s",
  async (failure) => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", async () => {
      if (failure === "network failure") throw new Error("unavailable");
      return new Response(JSON.stringify({ focus: null }), { status: failure === "http failure" ? 500 : 200 });
    });
    render(<TestingSection session={K} />);
    await settle();
    const section = within(testing());
    expect(section.queryByRole("heading", { name: "Sample frames" })).toBeNull();
    expect(section.queryByText(/^Database:/)).toBeNull();
    expect(section.getByRole("button", { name: "Open your own frame" })).toBeTruthy();
  },
);

it("FR-003: a chart header at level 3 offers no retry without a handler", () => {
  render(<ChartHeader level={3} report={ROOF} label="frame.jpg" sigma={8} />);
  expect(screen.getByRole("heading", { name: "No match", level: 3 })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Try again/ })).toBeNull();
});

it("FR-001: treats a non-list samples answer as a failed read", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ focus: null })));
  render(<SampleGrid current={null} onPick={vi.fn()} />);
  expect(await screen.findByText("The sample frames could not be listed.")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Sample frames" })).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
