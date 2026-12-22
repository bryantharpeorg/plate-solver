// 094 US3: the page takes and shows a sky position. Oracles: the spec's literal words
// (US3-S1, S2), its plus path in the 24-unit icon box, and the place worked out by hand
// from the typed numbers: 5h 33m is 83.25° and −5° 03′ 22″ is −5.056111°.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TargetMatch } from "../api";
import { ORION2 } from "../test/fixtures";
import { TIME } from "../test/targets";
import type { ObservingSession } from "../useSession";
import { useSession } from "../useSession";
import { Chart, DEFAULT_LAYERS } from "./Chart";
import { TargetSheet } from "./TargetSheet";

const ID = "05h33m00.0s -05d03m22s";
const POSITION: TargetMatch = {
  id: ID,
  messier: null,
  common_names: [],
  code: "Position",
  kind: "Sky position",
  family: "position",
  ra_deg: 83.25,
  dec_deg: -(5 + 3 / 60 + 22 / 3600),
  constellation: "Ori",
  major_arcmin: null,
  minor_arcmin: null,
  pa_deg: null,
  mag: null,
  class: "pointable",
};

afterEach(() => vi.unstubAllGlobals());

function Sheet({ close }: { close: () => void }) {
  const { session, put } = useSession();
  return <TargetSheet open target={session.target ?? null} put={put} onClose={close} />;
}

/** A console with no target that answers every search with the one position. */
function serve() {
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).startsWith("/api/targets?")) return new Response(JSON.stringify([POSITION]));
    const target = init?.method === "PUT" ? POSITION : null;
    return new Response(JSON.stringify({ site: null, target }));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("a sky position in the target sheet", () => {
  it("US3-S1: the empty search says a sky position can be typed", () => {
    serve();
    render(<Sheet close={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toBe(
      "Search by name, NGC, IC or Messier number, a planet's name, or a sky position such as 05h33m -05d03m.",
    );
  });

  it("US3-S2: the result shows the canonical text with a plus, and the press puts it", async () => {
    const fetch = serve();
    const close = vi.fn();
    render(<Sheet close={close} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search catalog" }), {
      target: { value: "5h33m -5d03m22s" },
    });
    const list = await screen.findByRole("list", { name: "Matching targets" });
    const [first] = within(list).getAllByRole("button");
    expect(first!.textContent).toContain(ID);
    expect(first!.textContent).toContain("Sky position · Pointable");
    expect(first!.textContent).not.toContain("mag");
    const icon = first!.querySelector("svg.icon-position")!;
    expect(icon).toBeTruthy();
    expect([...icon.querySelectorAll("*")].map((shape) => [shape.tagName, shape.getAttribute("d")])).toEqual([
      ["path", "M-8 0H8M0 -8V8"],
    ]);
    const path = icon.querySelector("path")!;
    expect(path.getAttribute("stroke")).toBe("currentColor");
    expect(path.getAttribute("fill")).toBe("none");
    fireEvent.click(first!);
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(fetch.mock.calls.find(([, init]) => init?.method === "PUT")?.[1]?.body).toBe(`{"target":"${ID}"}`);
  });
});

describe("a sky position on the chart", () => {
  it("US3-S3: the target's mark is a plus labelled with its id", () => {
    const mark = ORION2.objects.find((o) => o.id === "M42")!;
    const session: ObservingSession = {
      site: { lat_deg: 40, lon_deg: -75 },
      min_alt_deg: 15,
      target: POSITION,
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
    const target = container.querySelector(`[data-target="${ID}"]`)!;
    expect(target).toBeTruthy();
    expect(target.classList.contains("object-position")).toBe(true);
    const shapes = [...target.querySelectorAll(".target-symbol *")];
    expect(shapes.map((shape) => shape.tagName)).toEqual(["path"]);
    // A plus: one stroke across and one down, each as far either side of the centre.
    expect(shapes[0]!.getAttribute("d")).toMatch(/^M-([\d.]+) 0H\1M0 -\1V\1$/);
    expect(target.querySelector(".object-label")!.textContent).toBe(ID);
  });
});
