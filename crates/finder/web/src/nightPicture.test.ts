// US3-S1/S2. Oracles: FR-007's worked bytes and FR-008's design words.
// SVG's matrix, linear and gamma operations each clamp their output to [0, 1].
import { describe, expect, it } from "vitest";
import { readWebFile } from "./test/files";

const greys = [0, 4, 16, 32, 48, 96, 160, 255];
const redBytes = [0, 0, 41, 70, 90, 133, 175, 223];
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function number(element: Element, attribute: string): number {
  expect(element.hasAttribute(attribute), `${element.tagName}.${attribute}`).toBe(true);
  const value = Number(element.getAttribute(attribute));
  expect(Number.isFinite(value)).toBe(true);
  return value;
}

describe("night photographs", () => {
  it("blacks the sky and lifts the faint half through the SVG primitives", () => {
    const document = new DOMParser().parseFromString(readWebFile("index.html"), "text/html");
    const filter = document.querySelector("#red-only")!;
    expect(filter).not.toBeNull();
    expect(filter.getAttribute("color-interpolation-filters")).toBe("sRGB");
    expect([...filter.querySelectorAll("*")].map((element) => element.tagName)).toEqual([
      "feColorMatrix",
      "feComponentTransfer",
      "feFuncR",
      "feComponentTransfer",
      "feFuncR",
    ]);
    expect(filter.querySelectorAll("feFuncG, feFuncB, feFuncA")).toHaveLength(0);

    const actual = greys.map((grey) => {
      let red = grey / 255;
      for (const primitive of filter.children) {
        if (primitive.tagName === "feColorMatrix") {
          expect(primitive.getAttribute("type")).toBe("matrix");
          const matrix = (primitive.getAttribute("values") ?? "").trim().split(/\s+/).map(Number);
          expect(matrix).toHaveLength(20);
          const pixel = [grey / 255, grey / 255, grey / 255, 1, 1];
          red = clamp(matrix.slice(0, 5).reduce((sum, coefficient, i) => sum + coefficient * pixel[i]!, 0));
        } else {
          expect(primitive.tagName).toBe("feComponentTransfer");
          expect(primitive.children).toHaveLength(1);
          const fn = primitive.children[0]!;
          expect(fn.tagName).toBe("feFuncR");
          switch (fn.getAttribute("type")) {
            case "linear":
              red = clamp(number(fn, "slope") * red + number(fn, "intercept"));
              break;
            case "gamma":
              red = clamp(number(fn, "amplitude") * red ** number(fn, "exponent") + number(fn, "offset"));
              break;
            default:
              throw new Error(`unexpected red transfer: ${fn.outerHTML}`);
          }
        }
      }
      return Math.round(255 * red);
    });
    expect(actual).toEqual(redBytes);
  });

  it("describes the black point and square root in the night edition", () => {
    const design = readWebFile("../../../DESIGN.md").split(/\s+/).join(" ");
    expect(design).toContain(
      "then luminance at or below 3% is black and the rest rises as a square root to the same white, so a picture's faint half stays visible in red while its sky stays black",
    );
  });
});
