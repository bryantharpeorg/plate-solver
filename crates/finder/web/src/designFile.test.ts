// US15-S1. Oracle: FR-044's exact placements; no tolerance.
import { createHash } from "node:crypto";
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

describe("US15-S1: the design file places the moved parts", () => {
  it.each(placements)("places %s on its current page", (name, phrases) => {
    const entries = design.components.filter((entry) => entry.name === name);
    expect(entries).toHaveLength(1);
    const description = entries[0]!.description;
    for (const phrase of phrases) {
      expect.soft(description, name).toContain(phrase);
    }
    expect.soft(description, name).not.toMatch(/\bSetup\b/);
    for (const phrase of [
      "remains available in Setup",
      "after Aim point",
      "below Mount and pointing model",
      "between console and Setup",
    ]) {
      expect.soft(description, name).not.toContain(phrase);
    }
  });

  it("keeps the other descriptions as US8 left them, with each frame entry once", () => {
    for (const name of ["Start Page", "Page Bar", "Status Bar", "Settings Page"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }

    const movedNames = new Set<string>(placements.map(([name]) => name));
    const unchanged = design.components
      .filter(({ name }) => !movedNames.has(name))
      .map(({ name, description }) => ({ name, description }));
    // Saved from the 30 other descriptions before US15, after US8's design update.
    expect(createHash("sha256").update(JSON.stringify(unchanged)).digest("hex")).toBe(
      "abc9e971c9659bf26431de775eac8e76ea15c2c9f991a2a2ce329ee0d5b422e3",
    );
  });
});
