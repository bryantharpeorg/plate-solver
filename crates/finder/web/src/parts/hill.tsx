// A target's height through the night, cut into the sheet's edge, with the hours under it.
import type { SessionSite } from "../api";
import type { Choice } from "../plan";
import { through, tidy, type Box, type Height } from "../look/edge";
import { altAz, heights, nightOf, type Night as Dark } from "../sky/astro";
import { clock, degrees } from "../words";
import { across, Hours, NowDot, perDegree } from "./scale";

/**
 * The part of the night every screen shows: what is left of it, from a little before now until
 * the sky brightens. Early in the evening that is all of it, from sunset.
 */
export function stretch(dark: Dark, now: number): [number, number] {
  const to = dark.light + 1800;
  return [Math.min(to - 3 * 3600, Math.max(dark.set - 900, now - 2700)), to];
}

export interface Hill {
  dark: Dark;
  span: [number, number];
  edge: Height;
}

/** Points along the hill between the margins, and beyond each of them. */
const POINTS = 72;
export const PAST = 6;

export function hillOf(
  t: Pick<Choice, "ra" | "dec" | "moves">,
  site: { lat: number; lon: number },
  now: number,
): Hill | null {
  const dark = nightOf(site, now);
  if (dark == null) return null;
  const span = stretch(dark, now);
  const step = (span[1] - span[0]) / POINTS;
  const path = heights(t.moves ?? t, site, span[0] - PAST * step, span[1] + PAST * step, step).map((alt) =>
    Math.max(0, alt),
  );
  return { dark, span, edge: (x, box) => through(path, box, PAST)(x) * perDegree(box) };
}

export const siteOf = (site: SessionSite | null | undefined) =>
  site == null ? null : { lat: site.lat_deg, lon: site.lon_deg };

/** The best time, where it is now, and in yellow the part of the night asked for. */
export function HillMarks({
  box,
  hill,
  target,
  site,
  now,
  plan,
}: {
  box: Box;
  hill: Hill;
  target: Choice;
  site: { lat: number; lon: number };
  now: number;
  plan?: { from: number; to: number };
}) {
  const [from, to] = hill.span;
  const x = across(from, to, box);
  const lift = (t: number) => hill.edge(x(t), box);
  const best = Math.min(to, Math.max(from, target.best));
  const top = lift(best);
  const here = Math.min(to, Math.max(from, now));
  // The label sits inside the hill under its best hour. When that is now, the dot already says it.
  const apart = x(best) - x(here);
  const room = top > (box.wide ? 76 : 54) && !target.out && apart > 44;
  const labelX = Math.min(box.w - box.m - 44, x(best));
  const { alt } = altAz(target.ra, target.dec, site, now);
  // The height it has now sits beside the dot, low enough that all of it is inside the hill.
  const beside = x(here) + (box.wide ? 18 : 13);
  const under = Math.min(...[0, 18, 36].map((step) => hill.edge(beside + step, box)));
  const fits = under > (box.wide ? 44 : 26);
  const up = target.out ? null : { from: target.from ?? here, to: target.until ?? hill.dark.light };
  let ridge = "";
  if (plan != null)
    for (let px = x(plan.from); px <= x(plan.to); px += 2)
      ridge += `${ridge ? "L" : "M"}${tidy(px)} ${tidy(box.h - hill.edge(px, box))}`;
  return (
    <>
      <Hours from={from} to={to} box={box} />
      {up != null && up.to > up.from && (
        <line
          className="span"
          x1={tidy(x(Math.max(from, up.from)))}
          x2={tidy(x(Math.min(to, up.to)))}
          y1={box.h}
          y2={box.h}
        />
      )}
      {room && (
        <g textAnchor="middle">
          <text className="tx" x={tidy(labelX)} y={tidy(box.h - hill.edge(labelX, box) + (box.wide ? 36 : 25))}>
            Best
          </text>
          <text className="tx big" x={tidy(labelX)} y={tidy(box.h - hill.edge(labelX, box) + (box.wide ? 57 : 42))}>
            {clock(target.best)}
          </text>
        </g>
      )}
      {ridge && <path className="plan" d={ridge} />}
      <NowDot x={x(here)} up={lift(here)} box={box} />
      {alt > 0 && (!room || apart > 80) && fits && (
        <text
          className="tx big"
          x={tidy(beside)}
          y={tidy(box.h - under + (box.wide ? 28 : Math.min(22, under / 2 + 6)))}
        >
          {degrees(alt)}
        </text>
      )}
    </>
  );
}
