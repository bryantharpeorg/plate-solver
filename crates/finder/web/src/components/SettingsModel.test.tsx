// Oracle: 063 US23-S1 and FR-046; exact region absence and sibling order.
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
])("US23-S1: keeps the model and aim tap off Settings (%s)", (_kind, session) => {
  stub({ session });
  render(<SetupPage session={session} put={vi.fn(async () => {})} onBack={() => {}} />);

  expect(screen.queryByRole("region", { name: "Mount and pointing model" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Aim point" })).toBeNull();
  expect(screen.getByRole("region", { name: "Imaging camera" }).nextElementSibling).toBe(
    screen.getByRole("region", { name: "Recording" }),
  );
});
