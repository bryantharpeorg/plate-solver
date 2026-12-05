import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { V } from "./test/frame";
import { App } from "./App";
import { ORION2, SIMILAR_M42 } from "./test/fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

/** The console's API, answered from fixtures. */
function serve() {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const body =
      url === "/api/session"
        ? { site: null, target: null, session_kind: "visual" }
        : url === "/api/setup"
          ? V
          : url.startsWith("/api/solve")
            ? ORION2
            : url.startsWith("/api/similar")
              ? SIMILAR_M42
              : url.startsWith("/api/samples")
                ? [{ name: "orion2.jpg", label: "Orion2" }]
                : {
                    status: "ok",
                    version: "0.1.0",
                    database: { catalog: "hip_main", stars: 42212, patterns: 1, min_fov: 10, max_fov: 30 },
                    samples: 21,
                  };
    return new Response(JSON.stringify(body));
  });
  return calls;
}

const before = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("the console", () => {
  it("offers a sample or your own frame in Tools' Testing section", async () => {
    serve();
    window.history.replaceState(null, "", "/tools");
    render(<App />);
    const testing = within(await screen.findByRole("region", { name: "Testing" }));
    expect(await testing.findByRole("button", { name: "Chart the Orion sample" })).toBeTruthy();
    expect(testing.getByRole("button", { name: "Open your own frame" })).toBeTruthy();
  });

  it("restores the last sample in Testing and reads its title, roster, chart and field list in order", async () => {
    window.localStorage.setItem("finder.frame", JSON.stringify("orion2.jpg"));
    const calls = serve();
    window.history.replaceState(null, "", "/tools");
    render(<App />);
    const testing = within(await screen.findByRole("region", { name: "Testing" }));
    const pointing = await testing.findByRole("heading", { name: "Orion", level: 3 });
    expect(calls).toContain("/api/solve");

    // The roster under the card and the full list after the chart name the same stars alike.
    const [roster, listed] = testing.getAllByText("Alnilam, Alnitak, Mintaka") as [HTMLElement, HTMLElement];
    const chart = testing
      .getByRole("img", { name: "Chart of orion2.jpg with the solution drawn on it" })
      .closest("figure")!;
    const list = testing.getByRole("heading", { name: "In the field" });
    expect(before(pointing, roster)).toBe(true);
    expect(before(roster, chart)).toBe(true);
    expect(before(chart, list)).toBe(true);
    expect(before(list, listed)).toBe(true);
  });
});
