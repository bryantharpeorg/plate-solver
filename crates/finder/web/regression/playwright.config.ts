import { defineConfig } from "@playwright/test";
import { TELESCOPE } from "./console";

const REHEARSE = process.env["REHEARSE"];
const ALONE = TELESCOPE != null || REHEARSE != null;

// The regression checks: docs/regression.md says what they are for and how they are run.
export default defineConfig({
  testDir: ".",
  outputDir: "../test-results/regression",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // There is one real telescope. Of the simulated ones there is one for each of these, and they take their time, not the
  // computer's.
  workers: ALONE ? 1 : 10,
  fullyParallel: !ALONE,
  retries: 0,
  // A check that goes wrong on the telescope may be somebody who has pressed Stop, or a cable that has caught. Nothing is
  // moved again before somebody has looked.
  maxFailures: ALONE && (REHEARSE != null || process.env["MAY_MOVE"]?.trim() === "yes") ? 1 : 0,
  globalSetup: REHEARSE == null ? undefined : "./rehearse.ts",
  reporter: [["list"], ["./report.ts"]],
  use: {
    browserName: "chromium",
    actionTimeout: 30_000,
    viewport: { width: 448, height: 838 },
    hasTouch: true,
    locale: "en-US",
    trace: "retain-on-failure",
  },
});
