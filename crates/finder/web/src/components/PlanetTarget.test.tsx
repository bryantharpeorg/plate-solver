// 060 US4: the page shows a planet as a planet. Oracles: FR-014's pinned hint,
// symbol geometry and classes, and the route's own answer for Jupiter at the
// console's START (40° N 75° W, 2026-01-16T02:00:00Z), fetched by the rig above.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TargetMatch } from "../api";
import type { ObservingSession } from "../useSession";
import { useSession } from "../useSession";
import { ORION2 } from "../test/fixtures";
import { TIME } from "../test/targets";
import { Chart, DEFAULT_LAYERS } from "./Chart";
import { FamilyIcon } from "./Symbol";
import { TargetSheet } from "./TargetSheet";

// The route's own answer for `q=jup` at the console's START, with the site set:
// a geocentric J2000 place from the console's ephemeris, classed pointable.
const JUPITER: TargetMatch = {
  id: "Jupiter",
  messier: null,
  common_names: [],
  code: "Planet",
  kind: "Planet",
  family: "planet",
  ra_deg: 110.58126337040707,
  dec_deg: 22.36878959356376,
  constellation: "Gem",
  major_arcmin: null,
  minor_arcmin: null,
  pa_deg: null,
  mag: null,
  body: "jupiter",
  class: "pointable",
};

afterEach(() => vi.unstubAllGlobals());

describe("a planet as the session's target", () => {
  it("the sheet's hint names the planets, and a planet match keeps its icon and puts its name", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).startsWith("/api/targets?")) return new Response(JSON.stringify([JUPITER]));
      if (init?.method === "PUT")
        return new Response(
          JSON.stringify({ site: null, target: JSON.parse(String(init.body)).target === null ? null : JUPITER }),
        );
      return new Response(JSON.stringify({ site: null, target: null }));
    });
    vi.stubGlobal("fetch", fetch);
    const close = vi.fn();
    render(<Sheet close={close} />);
    expect(screen.getByRole("status").textContent).toBe(
      "Search by name, NGC, IC or Messier number, a planet's name, or a sky position such as 05h33m -05d03m.",
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search catalog" }), {
      target: { value: "jup" },
    });
    const list = await screen.findByRole("list", { name: "Matching targets" });
    const [first] = within(list).getAllByRole("button");
    expect(first!.textContent).toContain("Jupiter");
    expect(first!.textContent).toContain("Planet · Pointable");
    // A planet has no magnitude (060 decision 5), so its row shows none rather than "mag —".
    expect(first!.textContent).not.toContain("mag");
    const icon = first!.querySelector("svg.icon-planet")!;
    expect(icon).toBeTruthy();
    expect(icon.querySelector("circle")!.getAttribute("r")).toBe("4.4");
    expect(icon.querySelector("path")!.getAttribute("d")).toBe("M-8 2.4L8 -2.4");
    fireEvent.click(first!);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(fetch.mock.calls.find(([, init]) => init?.method === "PUT")?.[1]?.body).toBe('{"target":"Jupiter"}');
  });

  it("the chart marks a planet with the planet's symbol", () => {
    const mark = ORION2.objects.find((o) => o.id === "M78")!;
    const session: ObservingSession = {
      site: { lat_deg: 40, lon_deg: -75 },
      min_alt_deg: 15,
      target: JUPITER,
      time: TIME,
      pointing: { seq: 7, time: TIME - 120, ra_deg: ORION2.pointing!.ra_deg, dec_deg: ORION2.pointing!.dec_deg },
      guidance: {
        class: "pointable",
        placement: {
          on_frame: true,
          x: mark.x,
          y: mark.y,
          axes: [mark.radius_px, mark.minor_px],
          angle: mark.angle_deg,
        },
      },
    };
    const { container } = render(
      <Chart
        report={{ ...ORION2, pointing_seq: 7 }}
        imageUrl="/frame.jpg"
        label="orion2"
        busy={false}
        layers={DEFAULT_LAYERS}
        onLayers={() => {}}
        session={session}
      />,
    );
    const target = container.querySelector('[data-target="Jupiter"]')!;
    expect(target).toBeTruthy();
    expect(target.getAttribute("class")).toContain("object-planet");
    const symbol = target.querySelector(".target-symbol")!;
    expect(symbol.querySelector("circle")).toBeTruthy();
    expect(symbol.querySelector("path")).toBeTruthy();
    expect(target.textContent).toContain("Jupiter");
  });

  it("the family icon draws the planet as a disc crossed by a line", () => {
    const { container } = render(<FamilyIcon family="planet" />);
    const shape = container.querySelector("svg g")!;
    expect(shape.getAttribute("stroke")).toBe("currentColor");
    expect(shape.getAttribute("fill")).toBe("none");
    expect(shape.querySelector("path")!.getAttribute("d")).toBe("M-8 2.4L8 -2.4");
  });
});

function Sheet({ close }: { close: () => void }) {
  const { session, put } = useSession();
  return <TargetSheet open target={session.target ?? null} put={put} onClose={close} />;
}
