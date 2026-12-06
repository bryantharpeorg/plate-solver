// Oracles: spec 070's HERE fixtures, literal words and 072's exact request body.
// DOM order, call counts and enabled states allow no tolerance.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { HERE, HERE_M42 } from "../test/imageHere";
import { PAIRED, READY, UNTARGETED, V_STACKING } from "../test/imageViews";
import { TrackHere } from "./TrackHere";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const firstRead = () => screen.findByRole("region", { name: "Imaging run" });
const noButton = () => expect(screen.queryByRole("button", { name: "Track here" })).toBeNull();
const before = (first: Element, second: Element) =>
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

describe("Image's here hold", () => {
  it("US14-S1: names the pointing without a target and keeps a selected target's heading", async () => {
    for (const [session, region, heading] of [
      [HERE, "No target", "No target · pointing at Orion"],
      [HERE_M42, "Target M42", "M42 · Great Orion Nebula"],
    ] as const) {
      const rig = image(READY, { session });
      await firstRead();
      const target = within(screen.getByRole("region", { name: region }));
      expect(target.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
      const track = within(target.getByRole("region", { name: "Track" }));
      expect(track.getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("true");
      expect(track.getByRole("status").textContent).toBe("Tracking 05h 36m 12s −03° 36′ 00″ · Orion");
      expect(screen.queryByRole("button", { name: /^Recenter/ })).toBeNull();
      noButton();
      rig.unmount();
    }
  });

  it("US14-S2: offers Track here between Stack's line and fields only without a target or run", async () => {
    const onChange = vi.fn();
    const rig = image(READY, { session: UNTARGETED, onChange });
    await firstRead();
    expect(screen.getByRole("heading", { level: 2, name: "No target" })).toBeTruthy();
    const stack = within(screen.getByRole("region", { name: "Stack" }));
    const button = stack.getByRole("button", { name: "Track here" });
    before(
      stack.getByText("Takes subs one after another and stacks them into one picture. Turn Track on first."),
      button,
    );
    before(button, stack.getByRole("spinbutton", { name: "Red gain" }));
    before(button, stack.getByRole("button", { name: "Start stacking" }));
    fireEvent.click(button);
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(rig.requests.filter(({ method, url }) => method === "POST" && url === "/api/track")).toEqual([
      { method: "POST", url: "/api/track", body: '{"on":true,"here":true}' },
    ]);
    rig.unmount();

    for (const [view, session] of [
      [READY, PAIRED],
      [V_STACKING, UNTARGETED],
      [READY, { ...PAIRED, track: undefined }],
      [READY, undefined],
    ] as const) {
      const next = image(view, { session });
      await firstRead();
      if (view === V_STACKING) {
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        expect(screen.getByRole("region", { name: "Stack" })).toBeTruthy();
      }
      noButton();
      next.unmount();
    }
  });

  it("US14-S3: shows a refusal after the button, hides while disconnected and disables while pending", async () => {
    const onChange = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: "the finder camera has no live solve yet" }), { status: 409 }),
        ),
    );
    const first = render(<TrackHere session={UNTARGETED} onChange={onChange} />);
    const button = screen.getByRole("button", { name: "Track here" }) as HTMLButtonElement;
    fireEvent.click(button);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("the finder camera has no live solve yet");
    before(button, alert);
    expect(button.disabled).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    first.unmount();

    const second = render(
      <TrackHere session={{ ...UNTARGETED, mount: { ...UNTARGETED.mount!, connected: false } }} onChange={onChange} />,
    );
    noButton();
    second.unmount();

    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    render(<TrackHere session={UNTARGETED} onChange={onChange} />);
    const pending = screen.getByRole("button", { name: "Track here" }) as HTMLButtonElement;
    fireEvent.click(pending);
    expect(pending.disabled).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
