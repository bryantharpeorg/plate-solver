// 096 US6-S1: the page says that the telescope goes back by itself after a push. The oracles are
// the specification's literal words (the run's messages are US1-S1's and US1-S3's); all
// comparisons are exact and no clock is read.
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImagingRun, ImagingView } from "../api";
import { READY } from "../test/imageViews";
import { ImagingPage } from "./ImagingPage";

afterEach(() => vi.unstubAllGlobals());

const RULE =
  "After a push by hand, the run goes back to its target by itself once the telescope has been still for 1 minute. Stop the run before you move the telescope.";

const GOING_BACK: ImagingRun = {
  id: "2026-01-16T02-00-00Z-M42",
  state: "going_back",
  by: "page",
  target: { id: "NGC 1976", name: "M42", ra_deg: 83.82, dec_deg: -5.39 },
  started_at: 1768528800,
  elapsed_s: 125,
  settings: { subs: null, duration_s: 7200, keep_subs: true },
  subs: { stacked: 12, dropped: {} },
  stacking_since: 1768528860,
  message:
    "The telescope was pushed by hand. It goes back to M42 by itself once it has been still for 1 minute. 12 stacked so far.",
};

/** The Image page over one imaging view, on a console that serves no plan. */
async function page(view: ImagingView) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      String(input) === "/api/imaging/plan" ? new Response(null, { status: 404 }) : new Response(JSON.stringify(view)),
    ),
  );
  render(<ImagingPage night={false} onBack={() => {}} />);
  return within(await screen.findByRole("region", { name: "Imaging run" }));
}

describe("096 US6-S1: a run that is going back", () => {
  it.each([
    ["waiting for the telescope to be still", GOING_BACK.message],
    ["on its way back", "Going back to M42 after a push by hand. 12 stacked so far."],
    [
      "waiting for Track",
      "The telescope was pushed by hand and could not go back to M42 by itself. Turn Track on to go back. 12 stacked so far.",
    ],
  ])("%s: the message is an alert, with Stop and no stage list", async (_name, message) => {
    const region = await page({ ...READY, run: { ...GOING_BACK, message } });
    expect(region.getByRole("alert").textContent).toBe(message);
    expect(region.queryByRole("status")).toBeNull();
    expect(region.queryByRole("list", { name: "Run stages" })).toBeNull();
    expect(region.getByRole("button", { name: "Stop imaging run" })).toBeTruthy();
    expect(region.queryByRole("button", { name: "Start imaging run" })).toBeNull();
  });
});

describe("096 US6-S1: the page with no run", () => {
  it("says the rule below Start imaging run", async () => {
    const region = await page(READY);
    const start = region.getByRole("button", { name: "Start imaging run" });
    const rule = region.getByText(RULE, { exact: true });
    expect(rule.tagName).toBe("P");
    expect(rule.className).toBe("quiet");
    expect(start.compareDocumentPosition(rule) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(region.queryByRole("alert")).toBeNull();
  });
});
