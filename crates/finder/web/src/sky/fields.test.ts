import { describe, expect, it } from "vitest";
import { drawField, fieldOf, type StarField } from "./fields";
import { SIGHTS, type Sight } from "./sights";

const sight = (id: string) => SIGHTS.find((s) => s.id === id)!;
/** Where a place in the sky falls in a field: far enough from the poles, close to its middle. */
const put = (s: Sight, field: StarField, ra: number, dec: number) => ({
  x: (-(ra - s.ra) * Math.cos((dec * Math.PI) / 180)) / field.half,
  y: (dec - s.dec) / field.half,
});
const near = (field: StarField, { x, y }: { x: number; y: number }) =>
  field.stars.find((s) => Math.hypot(s.x - x, s.y - y) < 0.004);

/** Stands in for a canvas, which the tests have none of: it keeps a list of what it was told to do. */
function paper() {
  const said: { does: string; with: unknown[]; alpha: unknown }[] = [];
  const kept: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(kept, {
    get: (_, does) =>
      does in kept
        ? kept[does]
        : (...args: unknown[]) => {
            said.push({ does: String(does), with: args, alpha: kept.globalAlpha });
            return { addColorStop: () => undefined };
          },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, did: (does: string) => said.filter((s) => s.does === does) };
}
const STYLE = { star: "#fff", object: "#ccc", frame: "#999", box: null, angle: 0 };

describe("star fields", () => {
  it("has one for every sight, brightest star first", async () => {
    for (const s of SIGHTS) {
      const field = (await fieldOf(s.id))!;
      expect(field.half, s.id).toBeCloseTo(Math.max(0.6, (1.1 * s.size[0]) / 60), 2);
      expect(field.stars.length, s.id).toBeGreaterThanOrEqual(8);
      expect(field.stars.length, s.id).toBeLessThanOrEqual(140);
      field.stars.forEach(({ x, y, mag }, i) => {
        expect(Math.max(Math.abs(x), Math.abs(y)), s.id).toBeLessThanOrEqual(1);
        if (i > 0) expect(mag, s.id).toBeGreaterThanOrEqual(field.stars[i - 1]!.mag);
      });
    }
  });

  it("puts the Pleiades where they are, north up and east left", async () => {
    const m45 = sight("M45");
    const field = (await fieldOf("M45"))!;
    const alcyone = near(field, put(m45, field, 56.8712, 24.1051))!;
    const atlas = near(field, put(m45, field, 57.2906, 24.0534))!;
    const taygeta = near(field, put(m45, field, 56.302, 24.4673))!;
    expect(field.stars[0]).toBe(alcyone);
    expect(alcyone.mag).toBeCloseTo(2.87, 1);
    expect(atlas.mag).toBeCloseTo(3.62, 1);
    expect(atlas.x).toBeLessThan(alcyone.x);
    expect(taygeta.y).toBeGreaterThan(alcyone.y);
  });

  it("has none for a planet or anything else", async () => {
    expect(await fieldOf("Jupiter")).toBeNull();
    expect(await fieldOf("NGC 1")).toBeNull();
  });
});

describe("drawing one", () => {
  it("draws every star, larger and brighter the more light it gives", () => {
    const { ctx, did } = paper();
    const stars = [
      { x: -0.5, y: 0.5, mag: 4 },
      { x: 0.5, y: 0, mag: 11 },
    ];
    drawField(ctx, 200, sight("M45"), { half: 2, stars }, STYLE);
    const [bright, faint] = did("arc");
    expect(did("arc")).toHaveLength(2);
    // East is left and north is up, from the middle of the square.
    expect(bright!.with.slice(0, 2)).toEqual([-50, -50]);
    expect(bright!.with[2]).toBeGreaterThan(faint!.with[2] as number);
    expect(bright!.alpha).toBeGreaterThan(faint!.alpha as number);
  });

  it("gives a galaxy its own shape, leaning from north toward east", () => {
    const { ctx, did } = paper();
    const m31 = sight("M31");
    drawField(ctx, 300, m31, { half: 3, stars: [] }, STYLE);
    // On a page, from north toward east is against the clock.
    expect(did("rotate")[0]!.with[0]).toBeCloseTo((-35 * Math.PI) / 180, 6);
    const [across, along] = did("scale").at(-1)!.with as [number, number];
    expect(along / across).toBeCloseTo(m31.size[0] / m31.size[1], 6);
    expect(did("save").length).toBe(did("restore").length);
  });

  it("rings a cluster instead of making it glow", () => {
    const { ctx, did } = paper();
    drawField(ctx, 300, sight("M45"), null, STYLE);
    expect(did("createRadialGradient")).toHaveLength(0);
    // 110 arcminutes of a square 2 x 121 wide.
    expect(did("ellipse")[0]!.with[2]).toBeCloseTo((300 * 110) / 242 / 2, 1);
  });

  it("draws the camera's frame to scale, turned as the camera is", () => {
    const { ctx, did } = paper();
    drawField(ctx, 720, sight("M51"), { half: 0.6, stars: [] }, { ...STYLE, box: [46, 31], angle: 90 });
    // Ten pixels to the arcminute.
    expect((did("strokeRect")[0]!.with as number[]).map(Math.round)).toEqual([-230, -155, 460, 310]);
    expect(did("rotate").at(-1)!.with[0]).toBeCloseTo(-Math.PI / 2, 6);
  });
});
