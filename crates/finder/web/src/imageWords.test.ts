// US12-S1/S2. Oracle: FR-022 and owner approval 2's exact words; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

describe("US12: the design notes name Image's parts", () => {
  it("US12-S1: describes the built page, its tools, run and stack picture", () => {
    const design = readWebFile("../../../DESIGN.md");
    const lines = design.split("\n");
    for (const heading of ["### Imaging page — built", "### Imaging run — built"]) {
      expect(
        lines.filter((line) => line === heading),
        heading,
      ).toHaveLength(1);
    }

    const words = design.split(/\s+/).join(" ");
    for (const phrase of [
      "the list Image tools",
      "More",
      "Run stages",
      "Stack picture",
      "Save stack (FITS)",
      "Track here",
      "two columns from 64rem",
      "The Focus block has one button, Focus, which follows one focus star",
    ]) {
      expect(words, phrase).toContain(phrase);
    }
  });

  it("US12-S2: records each Image part once in the design file", () => {
    const design = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string }[];
    };
    for (const name of ["Image Rows", "Stack Picture", "Image More", "Imaging run"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }
  });
});
