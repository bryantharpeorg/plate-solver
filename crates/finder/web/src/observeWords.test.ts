// US12-S1. Oracle: FR-029's exact words; no tolerance.
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

describe("US12-S1: the design notes name Observe and Testing", () => {
  it("places Observe, Testing and the MCP activity banner in DESIGN.md", () => {
    const lines = readWebFile("../../../DESIGN.md").split("\n");
    for (const heading of [
      "### Observe page — built",
      "### Testing section — built",
      "### MCP activity banner — built",
    ]) {
      expect(
        lines.filter((line) => line === heading),
        heading,
      ).toHaveLength(1);
    }

    const words = lines.join("\n").split(/\s+/).join(" ");
    for (const phrase of ["steady dot", "the target line", "Testing section on Tools"]) {
      expect(words, phrase).toContain(phrase);
    }
    for (const phrase of ["survey view", "first-run", "frame chip"]) {
      expect(words, phrase).not.toContain(phrase);
    }
  });

  it("records each new component once in the design file", () => {
    const design = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string }[];
    };
    for (const name of ["Observe Page", "Testing Section", "MCP Activity Banner"]) {
      expect(
        design.components.filter((entry) => entry.name === name),
        name,
      ).toHaveLength(1);
    }
  });
});
