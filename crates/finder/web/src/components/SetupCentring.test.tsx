import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ObservingSession } from "../api";
import { readWebFile } from "../test/files";
import { useSession } from "../useSession";
import { SetupPage } from "./SetupPage";

// Oracles: the section's place on Settings (US3-S9), its own refusal and saved words and the
// console's refusal words (US3-S10), the session's wire shape (US3-S11), and the three
// documents' exact words (US3-S12). No tolerance.
const SESSION: ObservingSession = {
  site: { lat_deg: 40, lon_deg: -75 },
  min_alt_deg: 15,
  target: null,
};

const RANGE = "Centring limit must be a whole number from 2 to 12.";
const field = () => screen.getByRole("textbox", { name: "Centring gives up after" }) as HTMLInputElement;

function open(session: ObservingSession = SESSION, put = vi.fn(async () => {})) {
  render(<SetupPage session={session} put={put} onBack={() => {}} />);
  return put;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("US3-S9: Settings' centring limit", () => {
  it("sits after chart rotation and before the scope node, and saves the typed limit", async () => {
    const put = open();
    const rotation = screen.getByRole("region", { name: "Chart rotation" });
    const centring = screen.getByRole("region", { name: "Centring" });
    const scope = screen.getByRole("region", { name: "Scope node and camera" });
    expect(rotation.compareDocumentPosition(centring) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(centring.compareDocumentPosition(scope) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field().value).toBe("4");
    expect(within(centring).getByText("solves")).toBeTruthy();
    expect(
      screen.getByText(
        "An imaging run gives up centring after this many solves in a row that bring it no nearer. Raise it if runs give up while the finder camera is slow. Allowed: 2–12; a console restart sets it back to 4.",
      ),
    ).toBeTruthy();
    fireEvent.change(field(), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Save centring limit" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith({ centre_idle: 7 }));
    expect(put).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Centring limit saved.")).toBeTruthy();
  });

  it("shows no status line until the section has something to say", () => {
    open();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("US3-S10: what the page refuses and what the console refuses", () => {
  it.each(["1", "13", "4.5", "abc", ""])("sends nothing for %j and says why", (typed) => {
    const put = open();
    fireEvent.change(field(), { target: { value: typed } });
    fireEvent.click(screen.getByRole("button", { name: "Save centring limit" }));
    expect(screen.getByText(RANGE)).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it.each(["2", "12"])("sends the end of the range, %s", async (typed) => {
    const put = open();
    fireEvent.change(field(), { target: { value: typed } });
    fireEvent.click(screen.getByRole("button", { name: "Save centring limit" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith({ centre_idle: Number(typed) }));
  });

  it("shows the console's own words when it refuses", async () => {
    const reason = "centre_idle must be a whole number from 2 to 12";
    const put = open(
      SESSION,
      vi.fn(async () => {
        throw new Error(reason);
      }),
    );
    fireEvent.change(field(), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Save centring limit" }));
    expect(await screen.findByText(reason)).toBeTruthy();
    expect(put).toHaveBeenCalledWith({ centre_idle: 8 });
  });
});

describe("US3-S11: the page keeps centre_idle from the session", () => {
  it("shows the session's limit in the field", () => {
    open({ ...SESSION, centre_idle: 9 });
    expect(field().value).toBe("9");
  });

  it("keeps centre_idle from every read of the session", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ site: null, centre_idle: 9 })));
    const { result, unmount } = renderHook(() => useSession());
    await act(async () => {});
    expect(result.current.session.centre_idle).toBe(9);
    unmount();
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ site: null })));
    const empty = renderHook(() => useSession());
    await act(async () => {});
    expect(Object.hasOwn(empty.result.current.session, "centre_idle")).toBe(false);
  });
});

describe("US3-S12: the documents spell out Settings' order", () => {
  const words = (path: string) => readWebFile(path).split(/\s+/).join(" ");

  it("DESIGN.md places the centring limit between chart rotation and the scope node", () => {
    const design = words("../../../DESIGN.md");
    for (const phrase of [
      "chart rotation and the imaging run's centring limit from 2 to 12 solves, followed by Scope node and camera",
      "The `/settings` page edits",
      "Below minimum altitude and chart rotation on Settings",
    ]) {
      expect.soft(design.includes(phrase), phrase).toBe(true);
    }
  });

  it("the design file's Settings Page entry names Centring in its place", () => {
    const file = JSON.parse(readWebFile("../../../.impeccable/design.json")) as {
      components: { name: string; description: string }[];
    };
    const entries = file.components.filter((entry) => entry.name === "Settings Page");
    expect(entries).toHaveLength(1);
    expect(entries[0]!.description.split(/\s+/).join(" ")).toContain(
      "Chart rotation and Centring (2–12 solves) precede Scope node and camera",
    );
  });

  it("the console tour lists the Centring row", () => {
    expect(words("../../../docs/console-tour.md")).toContain(
      "| **Centring** | How many solves in a row an imaging run's centring waits without getting nearer before it gives up, 2–12, default 4",
    );
  });
});
