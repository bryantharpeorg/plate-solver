// Oracles: 070 US6-S5–S7, the supplied run/stack fixtures and 072's download routes.
// All text, download names, links and document order are exact.
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { DONE, ENDED, PAIRED, V_ENDED, V_STACKED } from "../test/imageViews";

afterEach(() => vi.unstubAllGlobals());

it("US6-S5: says what the run kept and dropped, then offers its two saves before the picture", async () => {
  image(V_ENDED, { session: PAIRED });
  const region = await screen.findByRole("region", { name: "Imaging run" });
  const run = within(region);
  const status = run.getByRole("status");
  expect(status.textContent).toBe(
    "Imaging run done: the two hours are up. 1396 subs stacked · saved on the console in runs/2026-01-16T02-00-00Z-M42.",
  );
  run.getByText("Track is still on: the top bar's Stop stops the mount.");
  const dropped = run.getByText("44 dropped: not solved 30, soft 14");
  const subs = run.getByText("Subs were not kept.");
  const picture = run.getByRole("link", { name: "Save picture" });
  expect(picture.getAttribute("href")).toBe("/api/imaging/stack/preview.jpg");
  expect(picture.getAttribute("download")).toBe("2026-01-16T02-00-00Z-M42.jpg");
  const fits = run.getByRole("link", { name: "Save stack (FITS)" });
  expect(fits.getAttribute("href")).toBe("/api/imaging/stack/stack.fits");
  expect(fits.getAttribute("download")).toBe("2026-01-16T02-00-00Z-M42.fits");
  const figure = screen.getByRole("figure", { name: "Stack picture" });
  for (const [first, second] of [
    [status, dropped],
    [dropped, subs],
    [subs, picture],
    [picture, fits],
    [region, figure],
  ]) {
    expect(first!.compareDocumentPosition(second!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  expect(within(figure).getByRole("img", { name: "Stack of 1396 subs" })).toBeTruthy();
  expect(run.getAllByRole("status")).toHaveLength(1);
  const stack = within(screen.getByRole("region", { name: "Stack" }));
  expect(stack.queryByRole("link", { name: "Save picture" })).toBeNull();
  expect(stack.queryByRole("link", { name: "Save stack (FITS)" })).toBeNull();
});

it("US6-S6: names kept subs and offers only the files that exist", async () => {
  const kept = image({ ...V_ENDED, run: { ...ENDED, settings: { ...ENDED.settings, keep_subs: true } } });
  let run = within(await screen.findByRole("region", { name: "Imaging run" }));
  run.getByText("Every sub is kept in runs/2026-01-16T02-00-00Z-M42/subs.");
  expect(run.queryByText("Subs were not kept.")).toBeNull();
  kept.unmount();

  const noFits = image({ ...V_ENDED, stack: { ...DONE, files: { json: "runs/2026-01-16T02-00-00Z-M42/stack.json" } } });
  run = within(await screen.findByRole("region", { name: "Imaging run" }));
  expect(run.getByRole("link", { name: "Save picture" })).toBeTruthy();
  expect(run.queryByRole("link", { name: "Save stack (FITS)" })).toBeNull();
  noFits.unmount();

  const noPreview = image({ ...V_ENDED, stack: { ...DONE, preview: undefined } });
  run = within(await screen.findByRole("region", { name: "Imaging run" }));
  expect(run.queryByRole("link", { name: "Save picture" })).toBeNull();
  expect(run.getByRole("link", { name: "Save stack (FITS)" })).toBeTruthy();
  expect(screen.queryByRole("figure", { name: "Stack picture" })).toBeNull();
  noPreview.unmount();

  image({ ...V_ENDED, stack: undefined });
  run = within(await screen.findByRole("region", { name: "Imaging run" }));
  expect(run.queryByRole("link", { name: "Save picture" })).toBeNull();
  expect(run.queryByRole("link", { name: "Save stack (FITS)" })).toBeNull();
  expect(screen.queryByRole("figure", { name: "Stack picture" })).toBeNull();
});

it("US6-S7: saves a stack without a retained run from its Stack region", async () => {
  image(V_STACKED);
  const stack = within(await screen.findByRole("region", { name: "Stack" }));
  const picture = stack.getByRole("link", { name: "Save picture" });
  const fits = stack.getByRole("link", { name: "Save stack (FITS)" });
  expect(picture.getAttribute("href")).toBe("/api/imaging/stack/preview.jpg");
  expect(picture.getAttribute("download")).toBe("2026-01-16T03-00-00Z.jpg");
  expect(fits.getAttribute("href")).toBe("/api/imaging/stack/stack.fits");
  expect(fits.getAttribute("download")).toBe("2026-01-16T03-00-00Z.fits");
  expect(stack.getByRole("status").compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(screen.getByRole("region", { name: "Imaging run" })).queryByRole("link")).toBeNull();
});
