// US15-S1. Oracle: FR-044's exact placements; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

const design = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
  components: { name: string; description: string }[];
};

const placements = [
  [
    "Stop",
    [
      "in the sticky TopBar shared by every page",
      "including Settings",
      "below 380px the site chip yields to Stop, with the site set on Start",
      "between pages",
    ],
  ],
  ["Setup MCP Section", ["Settings' last section, after Recording", "on entering Settings"]],
  ["Mount and Pointing Model", ["in Start's `Improve GoTo` card"]],
  ["Imaging Camera", ["on Settings below Scope node and camera"]],
  ["Recording", ["on Settings after Imaging camera"]],
] as const;

// The moved parts' old placements on Setup, which Settings and Start now hold.
const oldPlacements = [
  "remains available in Setup",
  "after Aim point",
  "below Mount and pointing model",
  "between console and Setup",
] as const;

describe("US15-S1: the design file places the moved parts", () => {
  it.each(placements)("places %s on its current page", (name, phrases) => {
    const entries = design.components.filter((entry) => entry.name === name);
    expect(entries).toHaveLength(1);
    const description = entries[0]!.description;
    for (const phrase of phrases) {
      expect.soft(description, name).toContain(phrase);
    }
    expect.soft(description, name).not.toMatch(/\bSetup\b/);
    for (const phrase of oldPlacements) {
      expect.soft(description, name).not.toContain(phrase);
    }
  });

  it("names each frame entry once, and no entry places a part on Setup", () => {
    for (const name of ["Start Page", "Page Bar", "Status Bar", "Settings Page"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }

    // Any wording that still puts a part on Setup; `Setup MCP Section` is a component's name.
    for (const { name, description } of design.components) {
      expect
        .soft(description, name)
        .not.toMatch(/\b(?:on|in|to|from|under|and) Setup\b(?! MCP Section)|\bSetup page\b/);
    }
  });
});
