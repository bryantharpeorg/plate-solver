// The Image page's Focus row rounds tonight's focus record as the focus block does
// (two decimals in arcseconds, one in pixels), not the record's raw float.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ImagingFocus } from "../api";
import { focusState } from "./ImageRows";

const AT = Date.UTC(2026, 0, 16, 2, 41) / 1000;

describe("the Focus row's state line", () => {
  it("rounds an arcsecond record to two decimals", () => {
    const focus: ImagingFocus = { unit: "arcsec", record: { tonight: { value: 5.255216426153561, at: AT } } };
    const { container } = render(<p>{focusState(focus)}</p>);
    expect(container.textContent).toMatch(/^5\.26″ · /);
    expect(container.textContent).not.toContain("5.2552");
  });

  it("keeps a pixel record at one decimal", () => {
    const focus: ImagingFocus = { unit: "px", record: { tonight: { value: 2.6216, at: AT } } };
    const { container } = render(<p>{focusState(focus)}</p>);
    expect(container.textContent).toMatch(/^2\.6 px · /);
  });
});
