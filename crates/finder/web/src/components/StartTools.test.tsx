// Oracles: 063 US5-S1–S4, FR-024–026, the specified imaging views and the
// saved paired Track session. Words, regions, requests and counts are exact;
// polling uses an injected clock and an exact 3000 ms observation window.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { LiveReport } from "../api";
import { ORION2 } from "../test/fixtures";
import { bareImaging, I, paired, readyImaging, rig, V } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function open(name: string) {
  const card = within(screen.getByRole("region", { name }));
  const header = card.getByRole("button", { name });
  if (header.getAttribute("aria-expanded") !== "true") {
    await act(async () => fireEvent.click(header));
  }
  expect(header.getAttribute("aria-expanded")).toBe("true");
  return card;
}

it("US5-S1: puts finder focus, the second sync and the aim tap inside their visual cards", async () => {
  vi.useFakeTimers();
  rig("/start", { session: paired, setup: V });
  await act(async () => {});
  const focus = await open("Focus the finder camera");
  expect(focus.getByRole("button", { name: "Start the finder camera's focus aid" })).toBeTruthy();
  expect(focus.queryByRole("combobox", { name: "Camera" })).toBeNull();
  expect(focus.queryByRole("heading", { name: "Focus a camera" })).toBeNull();
  const goto = await open("Improve GoTo");
  const model = within(goto.getByRole("region", { name: "Mount and pointing model" }));
  expect(model.getByRole("button", { name: "Second sync" })).toBeTruthy();
  const lineup = await open("Line up");
  expect(lineup.getByRole("region", { name: "Aim point" })).toBeTruthy();
  expect(lineup.queryByRole("region", { name: "Align the finder camera" })).toBeNull();
});

it("US5-S2: holds imaging focus and Track, alignment and calibration in their imaging cards", async () => {
  vi.useFakeTimers();
  let session = paired;
  const api = rig("/start", {
    session: paired,
    setup: I,
    imaging: readyImaging,
    answers: {
      "GET /api/session": {
        get body() {
          return session;
        },
      },
    },
  });
  await act(async () => {});
  const focus = await open("Focus the imaging camera");
  const aid = focus.getByRole("region", { name: "Focus" });
  expect(within(aid).getByRole("button", { name: "Focus" })).toBeTruthy();
  const track = focus.getByRole("region", { name: "Track" });
  expect(Boolean(aid.compareDocumentPosition(track) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  const toggle = within(track).getByRole("switch", { name: "Track" });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(focus.queryByRole("heading", { name: "Focus a camera" })).toBeNull();
  // The response must be read immediately through App's session refresh, before
  // any timer tick; a local Track view would leave the checked switch stale.
  session = { ...paired, track: { ...paired.track!, wanted: false, state: "off" } };
  await act(async () => fireEvent.click(toggle));
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(api.fetch.mock.calls.filter(([url, init]) => url === "/api/track" && init?.method === "POST")).toEqual([
    ["/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"on":false}' }],
  ]);
  const lineup = await open("Line up");
  const alignment = within(lineup.getByRole("region", { name: "Align the finder camera" }));
  expect(alignment.getByRole("button", { name: "Start aligning" })).toBeTruthy();
  expect(lineup.queryByRole("region", { name: "Aim point" })).toBeNull();
  const darks = await open("Darks & flats");
  const calibration = within(darks.getByRole("region", { name: "Calibration" }));
  expect(calibration.getByRole("button", { name: "Take darks" })).toBeTruthy();
  expect(calibration.getByRole("button", { name: "Take flats" })).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Camera" })).toBeNull();
});

it("US5-S3: explains when the bare imaging view cannot yet show focus or darks and flats", async () => {
  vi.useFakeTimers();
  rig("/start", { session: paired, setup: I, imaging: bareImaging });
  await act(async () => {});
  const focus = await open("Focus the imaging camera");
  expect(focus.getByText("The imaging camera's focus aid shows here once the imaging camera is ready.")).toBeTruthy();
  const darks = await open("Darks & flats");
  expect(darks.getByText("The darks and flats show here once the imaging camera is ready.")).toBeTruthy();
});

it("US5-S4: uses App's one live stream and reads imaging only for an imaging session", async () => {
  vi.useFakeTimers();
  const visual = rig("/start", { session: paired, setup: V });
  const listen = vi.spyOn(EventSource.prototype, "addEventListener");
  await act(async () => {});
  const lineup = await open("Line up");
  const live: LiveReport = {
    frame_id: 42,
    time: paired.time!,
    pointing_seq: null,
    preview_seq: 42,
    stars: ORION2.detected.length,
    report: ORION2,
  };
  const receive = listen.mock.calls.find(([type]) => type === "live")![1] as EventListener;
  act(() => receive(new MessageEvent("live", { data: JSON.stringify(live) })));
  // A photograph from App's stream reaches the aim tap in this card.
  expect(lineup.getByRole("img", { name: "Live preview, frame 42" }).getAttribute("src")).toBe(
    "/api/live/preview.jpg?seq=42",
  );
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(visual.fetch.mock.calls.filter(([url]) => url === "/api/imaging")).toHaveLength(0);
  expect(visual.sources).toHaveLength(1);
  expect(visual.sources[0]!.url).toBe("/api/live");
  visual.unmount();

  const imaging = rig("/start", { session: paired, setup: I, imaging: readyImaging });
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(imaging.fetch.mock.calls.filter(([url]) => url === "/api/imaging").length).toBeGreaterThanOrEqual(1);
});
