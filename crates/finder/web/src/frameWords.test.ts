// US8-S1. Oracle: FR-036 and FR-037's exact design and glossary words; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

describe("US8-S1: the design notes and glossary name the frame", () => {
  it("describes the built pages, bars and their exceptions once", () => {
    const design = readWebFile("../../../DESIGN.md");
    const lines = design.split("\n");
    for (const heading of [
      "### Start page — built",
      "### Page bar — built",
      "### Status bar and panel — built",
      "### Settings page — built",
    ]) {
      expect(
        lines.filter((line) => line === heading),
        heading,
      ).toHaveLength(1);
    }
    expect(lines).not.toContain("### Setup page — built");

    const words = design.split(/\s+/).join(" ");
    for (const phrase of [
      "Breakpoints in use: 40rem",
      "80rem (the page bar moves into the top bar)",
      "the exception to the 44px rule",
      "the site chip while no session kind is set",
    ]) {
      expect(words.split(phrase), phrase).toHaveLength(2);
    }
    expect(words).toContain("with the site set on Start");
    expect(words).not.toContain("the Setup link");
    expect(words).not.toContain("available in Setup");
  });

  it("records each frame component once and describes when the top bar shows the site", () => {
    const design = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string; description: string }[];
    };
    for (const name of ["Start Page", "Page Bar", "Status Bar", "Settings Page"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }
    expect(design.components.some((entry) => entry.name === "Setup Page")).toBe(false);
    const topBar = design.components.filter((entry) => entry.name === "Top Bar");
    expect(topBar).toHaveLength(1);
    expect(topBar[0]!.description).toContain("site chip while no session kind is set");
  });

  it("places Chart rotation in Settings in the glossary", () => {
    const glossary = readWebFile("../../../GLOSSARY.md");
    const entry = glossary.match(/\*\*Chart rotation\*\*:\s*([\s\S]*?)(?=\n\*\*|$)/);
    expect(entry).not.toBeNull();
    const words = entry![1]!.split(/\s+/).join(" ");
    expect(words).toContain("set in Settings");
    expect(words).not.toContain("set in Setup");
  });
});
