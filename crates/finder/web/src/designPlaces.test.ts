// US25-S1. Oracle: FR-047's exact placements in the design notes; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

describe("US25-S1: the design notes place the moved parts", () => {
  it("places all nine parts on Start or Settings and removes their old placements", () => {
    const words = readWebFile("../../../DESIGN.md").split(/\s+/).join(" ");

    for (const phrase of [
      "Without a site the block links to `/start`.",
      "disables the model actions on Start",
      "`McpSection` is Settings' last section, after Recording",
      "Settings' `ImagingCameraSection`, below Scope node and camera",
      "`MountSection`, in Start's `Improve GoTo` card",
      "The `/settings` page edits",
      "the site is set on Start's `Equipment & site` card",
      "Below minimum altitude and chart rotation on Settings",
      "The Aim point section, in Start's `Line up` card of a visual session,",
      "On the Settings page, after Imaging camera,",
    ]) {
      expect.soft(words.includes(phrase), phrase).toBe(true);
    }

    for (const phrase of [
      "after Aim point",
      "links to `/setup`",
      "Setup's `MountSection`",
      "site latitude and longitude",
      "Setup's Aim point",
      "after the aim point",
    ]) {
      expect.soft(words.includes(phrase), phrase).toBe(false);
    }
  });
});
