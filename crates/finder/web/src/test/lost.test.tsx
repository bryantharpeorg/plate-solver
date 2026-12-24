// The telescope is out of reach, or no longer knows this phone.
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fresh, headline, later, night, open, serve } from "./page";

fresh();

describe("out of touch", () => {
  it("says the telescope carries on with a photograph", async () => {
    const at = await open(night("runStacking"));
    at.down = true;
    // A gap of a second or two is Wi-Fi being Wi-Fi.
    await later(2500);
    expect(headline()).toMatch(/ left$/);
    await waitFor(() => expect(headline()).toBe("Can't reach the telescope"), { timeout: 6000 });
    expect(screen.getByText(/carries on photographing/)).toBeTruthy();
  });

  it("asks to be paired again when the console no longer knows this phone", async () => {
    serve(night("focused"));
    vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
    vi.resetModules();
    const { Scope } = await import("../Scope");
    await act(async () => void render(<Scope />));
    await waitFor(() => expect(headline()).toBe("Pair this device again"));
  });
});
