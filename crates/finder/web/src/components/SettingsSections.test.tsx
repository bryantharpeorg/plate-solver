// Oracle: 063 US10-S1 and FR-033. Names, absence and document order are exact.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { paired, stub } from "../test/frame";
import { SetupPage } from "./SetupPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ["paired", paired],
  ["visual", { ...paired, session_kind: "visual" as const }],
])("US10-S1: keeps Settings' sections in order without the site or field warning (%s)", (_kind, session) => {
  stub({ session });
  render(<SetupPage session={session} put={vi.fn(async () => {})} onBack={() => {}} />);

  expect(screen.queryByRole("textbox", { name: "Latitude" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Longitude" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Save site" })).toBeNull();
  expect(screen.queryByText(/^Camera field/)).toBeNull();
  expect(screen.queryByText(/^Database range/)).toBeNull();

  const regions = ["Minimum altitude", "Chart rotation", "Scope node and camera", "Imaging camera", "Recording"].map(
    (name) => screen.getByRole("region", { name }),
  );
  for (let i = 1; i < regions.length; i++) {
    expect(regions[i - 1]!.compareDocumentPosition(regions[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
});
