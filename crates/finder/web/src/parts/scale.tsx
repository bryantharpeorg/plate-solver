// Marks shared by the edges that run along a stretch of time.
import { tidy, type Box } from "../look/edge";
import { clock, LOCALE } from "../words";

/** Where a moment falls across the window. */
export const across = (from: number, to: number, box: Box) => (t: number) =>
  box.m + ((t - from) / (to - from)) * (box.w - 2 * box.m);
/** The moment at a place across the window. */
export const moment = (from: number, to: number, box: Box) => (x: number) =>
  from + ((x - box.m) / (box.w - 2 * box.m)) * (to - from);

/** Pixels of edge for one degree of height in the sky. */
export const perDegree = (box: Box) => Math.min(box.wide ? 3 : 1.72, (box.h * 0.42) / 90);

export const labelY = (box: Box) => box.h + (box.wide ? 25 : 20);

export const NowDot = ({ x, up = 0, box }: { x: number; up?: number; box: Box }) => (
  <circle className="now" cx={tidy(x)} cy={tidy(box.h - up)} r={box.wide ? 9 : 7.5} />
);

const HOUR = new Intl.DateTimeFormat(LOCALE, { hour: "numeric" });
const hourText = (t: number) => HOUR.format(t * 1000);

/** The base line with a tick and a number at every hour there is room for. */
export function Hours({ from, to, box, last }: { from: number; to: number; box: Box; last?: string }) {
  const x = across(from, to, box);
  const room = (box.w - 2 * box.m) / ((to - from) / 3600);
  const every = [0.25, 0.5, 1, 2, 3, 4].find((h) => h * room >= (h < 1 ? 1.4 : 1) * (box.wide ? 60 : 44)) ?? 6;
  const step = every * 3600;
  // Hours on the clock, not hours from an odd start: the zone's offset may not be whole.
  const offset = -new Date(from * 1000).getTimezoneOffset() * 60;
  const marks: number[] = [];
  for (let t = Math.ceil((from + offset) / step) * step - offset; t <= to; t += step) marks.push(t);
  // In red light its letters are wider than otherwise.
  const end = last != null ? box.w - box.m - last.length * (box.wide ? 9 : 8.2) : Infinity;
  return (
    <>
      <line className="base" x1={box.m} x2={box.w - box.m} y1={box.h} y2={box.h} />
      {marks.map((t, i) => {
        const at = tidy(x(t));
        const whole = Math.round((t + offset) / 60) % 60 === 0;
        const text = whole ? hourText(t) : clock(t);
        const short = i > 0 && i < marks.length - 1 ? text.replace(/\s?[AP]M$/i, "") : text;
        const wide = short.length * (box.wide ? 4.2 : 3.8);
        return (
          <g key={t}>
            <line className="tick" x1={at} x2={at} y1={box.h} y2={box.h + 5} />
            {at + wide < end - 8 && (
              <text
                className="tx"
                x={Math.max(box.m + wide, Math.min(box.w - box.m - wide, at))}
                y={labelY(box)}
                textAnchor="middle"
              >
                {short}
              </text>
            )}
          </g>
        );
      })}
      {last != null && (
        <text className="tx strong" x={box.w - box.m} y={labelY(box)} textAnchor="end">
          {last}
        </text>
      )}
    </>
  );
}

/** How much of the time has gone, and when it will be done. */
export function Timeline({
  box,
  from,
  to,
  now,
  last,
}: {
  box: Box;
  from: number;
  to: number;
  now: number;
  /** What is written at its end. */
  last: string | undefined;
}) {
  const x = across(from, to, box);
  const at = x(Math.min(now, to));
  return (
    <>
      <Hours from={from} to={to} box={box} last={last} />
      <path className="plan" d={`M${tidy(box.m)} ${box.h}H${tidy(at)}`} />
      <NowDot x={at} box={box} />
    </>
  );
}
