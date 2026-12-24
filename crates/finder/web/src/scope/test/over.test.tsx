// What lies over the page, one thing over the other: how far each way out of it leads.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { button, fresh, later, more, night, open, press, tap } from "./page";

fresh();

/** The phone's own back button, which answers a moment later. */
const back = () =>
  act(async () => {
    const there = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    history.back();
    await there;
  });
const settled = () => later(30);
const on = () => screen.queryByRole("dialog")?.getAttribute("aria-label") ?? null;
const escape = () => act(async () => void fireEvent.keyDown(document.body, { key: "Escape" }));

/** A target's page, which is a step of its own, and two sheets over it. */
async function twoDeep() {
  const at = await open(night("focused"));
  await tap("Choose M42");
  await more(/^Camera/);
  expect(on()).toBe("Camera");
  return at;
}

describe("two sheets, one over the other", () => {
  it("go one at a time with the phone's back button, and nothing else does", async () => {
    await twoDeep();
    await back();
    expect(on()).toBe("More");
    await back();
    expect(on()).toBeNull();
    expect(button("Photograph M42")).toBeTruthy();
    await back();
    expect(button("Choose M42")).toBeTruthy();
  });

  it("go one at a time with Escape as well", async () => {
    await twoDeep();
    await escape();
    expect(on()).toBe("More");
    await escape();
    expect(on()).toBeNull();
  });

  it("go together at Done, and leave no step behind", async () => {
    await twoDeep();
    await tap("Done");
    expect(on()).toBeNull();
    await settled();
    await back();
    expect(button("Choose M42")).toBeTruthy();
  });

  it("go together at a press on the page behind them", async () => {
    await twoDeep();
    await act(async () => void fireEvent.click(document.querySelector(".veil")!));
    expect(on()).toBeNull();
    await settled();
    await back();
    expect(button("Choose M42")).toBeTruthy();
  });

  it("give the keyboard back to what had it before the first of them", async () => {
    await open(night("focused"));
    button("More").focus();
    await more(/^Camera/);
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    await tap("Done");
    expect(document.activeElement).toBe(button("More"));
  });

  it("go when what they are about has gone, and do not come back with it", async () => {
    const at = await twoDeep();
    await press(within(screen.getByRole("dialog")).getByRole("button", { name: /^Each photo/ }));
    expect(on()).toBe("Each photo");
    const { settings } = at.now.imaging;
    at.now.imaging["settings"] = null;
    await act(async () => (await import("../console")).refresh());
    await later(50);
    expect(on()).toBe("Camera");
    at.now.imaging["settings"] = settings;
    await act(async () => (await import("../console")).refresh());
    await later(50);
    expect(on()).toBe("Camera");
  });
});

describe("a question over a sheet", () => {
  it("is taken away by the phone's back button, and the sheet is still there", async () => {
    await open(night("focused", (n) => void (n.session["site"] = { lat_deg: 40.1234, lon_deg: 75.5 })));
    await more(/^Mount/, /^Place/);
    const [, lon] = within(screen.getByRole("dialog")).getAllByRole("textbox");
    fireEvent.change(lon!, { target: { value: "75.5" } });
    await press(button("Save this place"));
    expect(on()).toBe("75.5° east or west?");
    await back();
    expect(on()).toBe("Place");
    await back();
    expect(on()).toBe("Mount");
  });
});
