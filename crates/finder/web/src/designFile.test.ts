// US15-S1. Oracle: FR-044's exact component placements; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

const design = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
  components: { name: string; description: string }[];
};

describe("US15-S1: the design file places the moved parts", () => {
  it.each([
    {
      name: "Stop",
      placements: [
        "in the sticky TopBar shared by every page",
        "including Settings",
        "below 380px the site chip yields to Stop, with the site set on Start",
        "between pages",
      ],
    },
    {
      name: "Setup MCP Section",
      placements: ["Settings' last section, after Recording", "on entering Settings"],
    },
    {
      name: "Mount and Pointing Model",
      placements: ["in Start's `Improve GoTo` card"],
    },
    {
      name: "Imaging Camera",
      placements: ["on Settings below Scope node and camera"],
    },
    {
      name: "Recording",
      placements: ["on Settings after Imaging camera"],
    },
  ])("places $name and removes its old page references", ({ name, placements }) => {
    const entries = design.components.filter((entry) => entry.name === name);
    expect(entries, name).toHaveLength(1);
    const description = entries[0]!.description;
    for (const phrase of placements) {
      expect.soft(description, name).toContain(phrase);
    }
    expect.soft(description, name).not.toMatch(/\bSetup\b/);
    for (const phrase of ["remains available in Setup", "after Aim point", "below Mount and pointing model"]) {
      expect.soft(description, name).not.toContain(phrase);
    }
  });

  it("keeps each of US8's four frame component names once", () => {
    for (const name of ["Start Page", "Page Bar", "Status Bar", "Settings Page"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }
  });
});
