// A night of several targets as one line: at every hour, how high the one stands that is being
// photographed then. It is cut into the sheet's edge like a single target's hill.
import { tidy, type Box, type Height } from "../look/edge";
import { plainly } from "../position";
import { altAz, type Site } from "../sky/astro";
import { across, Hours, moment, NowDot, perDegree } from "./scale";

export interface Piece {
  id: string;
  from: number;
  to: number;
  /** Where it is in the sky, or null when the page has not been told. */
  at: { ra: number; dec: number } | null;
}

const ON = 600;
/** The minutes on the way from one to the next are not worth a gap of their own. */
const joined = (pieces: Piece[]) =>
  pieces.map((p, i) => {
    const next = pieces[i + 1];
    return next != null && next.from - p.to < ON ? { ...p, to: next.from } : p;
  });

export function skyline(pieces: Piece[], site: Site, [from, to]: [number, number]): Height {
  const all = joined(pieces);
  return (x, box) => {
    const t = moment(from, to, box)(x);
    const on = all.find((p) => p.from <= t && t < p.to);
    if (on?.at == null) return 0;
    return Math.max(0, altAz(on.at.ra, on.at.dec, site, t).alt) * perDegree(box);
  };
}

/** The hours, where one target gives way to the next, their names, and in yellow the one that is picked. */
export function SkylineMarks({
  box,
  span: [from, to],
  pieces,
  edge,
  picked,
  now,
}: {
  box: Box;
  span: [number, number];
  pieces: Piece[];
  edge: Height;
  picked: string | null;
  now: number;
}) {
  const x = across(from, to, box);
  const here = x(Math.min(to, Math.max(from, now)));
  // A list that begins at once begins by the console's clock, which may be a second ahead. A pixel on it has begun.
  const up = edge(here + 1, box);
  /** How much room a letter takes. The one that is picked is written larger. */
  const letter = (id: string) => (box.wide ? 8.7 : 8.4) * (id === picked ? 1.12 : 1);
  return (
    <>
      <Hours from={from} to={to} box={box} />
      {joined(pieces).map((p, i, all) => {
        const [a, b] = [x(Math.max(from, p.from)), x(Math.min(to, p.to))];
        if (b - a < 2) return null;
        // As many points as the edge itself has, so that the two run together.
        let ridge = "";
        for (let px = a + 1; px < b - 1; px += 2)
          ridge += `${ridge ? "L" : "M"}${tidy(px)} ${tidy(box.h - edge(px, box))}`;
        // Its name goes in the middle, or to the side where one that is rising or sinking is higher.
        const name = plainly(p.id);
        const long = name.length * letter(p.id);
        const room = (b - a - long) / 2 - 4;
        const low = (at: number) => Math.min(...[-0.5, 0, 0.5].map((s) => edge(at + s * long, box)));
        const spots = room > 0 ? [0, -0.5, 0.5, -1, 1].map((s) => (a + b) / 2 + s * room) : [];
        const spot = spots.find((at) => low(at) > (box.wide ? 44 : 30));
        const next = all[i + 1];
        const meets = next != null && next.from === p.to ? Math.min(edge(b - 2, box), edge(b + 2, box)) : 0;
        return (
          <g key={`${p.id} ${i}`}>
            {meets > 4 && <line className="tick" x1={tidy(b)} x2={tidy(b)} y1={box.h} y2={tidy(box.h - meets)} />}
            {p.id === picked && ridge !== "" && <path className="plan" d={ridge} />}
            {spot != null && (
              <text
                className={p.id === picked ? "tx big" : "tx"}
                x={tidy(spot)}
                y={tidy(box.h - low(spot) + (box.wide ? 30 : 22))}
                textAnchor="middle"
              >
                {name}
              </text>
            )}
          </g>
        );
      })}
      <NowDot x={here} up={up} box={box} />
    </>
  );
}
