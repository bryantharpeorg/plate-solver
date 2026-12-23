// Turning the focuser. The star close up, how wide it is in figures that read from across
// the yard, and its last half minute as the ground falling away to the right.
import type { FocusStar } from "../../api";
import { finderAid, type Night } from "../console";
import { bestBefore, camera, finderFocusView, focusView, inPixels } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, through, tidy, type Box, type Height } from "../look/edge";
import { cover, Photo } from "../look/Photo";
import { FinderView, LiveSince } from "../parts/Finder";
import { labelY, NowDot } from "../parts/scale";
import { lastRough, reach, RoughView, spanFor, starAt, StarView } from "../parts/Star";
import { toggleSound, useSound } from "../parts/sound";
import { course, narrowest, shownOf, widthsOf, type Widths } from "../width";
import { span as length } from "../words";

/** The last there was to see of the star, which the console forgets as soon as it is done with it. */
let last: { since: number; slots: Slots } | null = null;

export function focusSlots(n: Night): Slots {
  if (finderAid(n) || !camera(n)) return finderSlots(n);
  const aid = n.imaging?.focus?.aid;
  const base: Slots = {
    scene: "finder",
    turn: "you",
    sheet: "low",
    bare: true,
    view: focusView(n, n.rings),
    picture: (box) => <FinderView box={box} />,
    caption: <LiveSince n={n} />,
  };
  const photo = n.imaging?.frame?.preview;
  // The star stays until there is a photo of the whole picture to put in its place.
  if (aid?.field && photo == null && last?.since === aid.since)
    return { ...last.slots, view: base.view, caption: <span>One star, close up</span>, aside: undefined };
  // Once it is over, the photo the sharpness was read from is the best evidence of it.
  if (aid == null || aid.state === "ended" || aid.field)
    return photo == null
      ? base
      : {
          ...base,
          scene: "whole",
          picture: (box) => <Photo src={photo} alt="The camera's last photo" place={cover(box, { turn: true })} />,
          caption: <span>The camera's last photo</span>,
        };

  const read = aid.stage === "fine" ? aid.star : undefined;
  if (read != null) {
    const shown = shownOf(read, n.widths);
    const values = filled(shown).slice(-120);
    const best = narrowest(read, shown);
    const { past, home } = course(shown, widthsOf(read, n.widths), best ?? Infinity);
    // One number for the figure, the lines beside the star, the ground and the ear: what the last few photos say.
    const px = values.at(-1) ?? read.px;
    const star = { ...read, px, best_px: best, passed: past, found: home || (read.found && !past) };
    const goal = sharpest(n);
    // Without a record the ground's lowest is what a sharp star usually is.
    const lift = (box: Box) => rise(values, star.best_px, goal?.px ?? 3, box);
    const slots: Slots = {
      ...base,
      scene: "star",
      sheet: undefined,
      bare: false,
      picture: (box) => <StarView box={box} star={star} since={aid.since} frame={n.imaging?.frame} />,
      caption: <span>One star, close up, live</span>,
      edge: ground(values, lift),
      marks: (box) => (
        <>
          <Gauge box={box} px={star.px} looks={n.looks} over={ground(values, lift)} />
          <Trace
            box={box}
            values={values}
            best={star.best_px}
            goal={goal}
            lift={lift(box)}
            seconds={(values.length * (aid.cadence_ms ?? 1000)) / 1000}
          />
        </>
      ),
      work: <Figure value={star.px ?? null} />,
      aside: <Sound star={star} />,
    };
    last = { since: aid.since, slots };
    return slots;
  }
  if (aid.rough_frame != null) {
    const values = n.rings;
    const lift = (box: Box) => rise(values, undefined, null, box);
    const width = values.at(-1);
    return {
      ...base,
      scene: "rough",
      sheet: undefined,
      bare: values.length < 2,
      picture: (box) => (
        <RoughView box={box} frame={aid.rough_frame!} sensor={n.imaging?.camera?.width ?? 6248} since={aid.since} />
      ),
      caption: <span>{width != null ? "The brightest star, live" : "The whole field, live"}</span>,
      edge: values.length > 1 ? ground(values, lift) : flat,
      marks: (box) =>
        values.length > 1 && lastRough() != null ? (
          <>
            <Gauge box={box} px={width} over={ground(values, lift)} />
            <Trace box={box} values={values} lift={lift(box)} />
          </>
        ) : null,
      work: <Figure value={width ?? null} about />,
    };
  }
  return base;
}

/** The finder camera's own focuser: rarely needed, the same screen. */
function finderSlots(n: Night): Slots {
  const aid = n.finder;
  const running = finderAid(n);
  const values = filled(aid?.history ?? []);
  const lift = (box: Box) => rise(values, aid?.best, null, box);
  const drawn = running && values.length > 1;
  return {
    scene: "finder",
    turn: "you",
    bare: !drawn,
    view: finderFocusView(n, aid),
    picture: (box) => <FinderView box={box} />,
    caption: <LiveSince n={n} />,
    edge: drawn ? ground(values, lift) : flat,
    marks: (box) => (drawn ? <Trace box={box} values={values} best={aid?.best} lift={lift(box)} /> : null),
    work: running ? <Figure value={aid?.median?.value ?? null} /> : null,
  };
}

/** A reading that failed is drawn at the last good one: a gap in the ground would read as a cliff. */
function filled(history: Widths): number[] {
  const out: number[] = [];
  for (const v of history) {
    const last = v ?? out.at(-1);
    if (last != null) out.push(last);
  }
  return out;
}

interface Goal {
  px: number;
  words: string;
}

/** The narrowest the stars have been, tonight or on any night before, in the sensor's own pixels. */
export function sharpest(n: Night): Goal | null {
  const now = n.imaging?.focus?.record?.tonight;
  const best = now ?? bestBefore(n);
  const px = best != null ? inPixels(n, best.value) : null;
  return px != null ? { px, words: now != null ? "Earlier tonight" : "Your best" } : null;
}

/**
 * Height for a width. Each halving of the star drops the ground as far as the one before it, and
 * the ground is only down at its lowest once the star is as small as it was the last time. Even
 * then there is room under it for the words about the best so far.
 */
export function rise(
  values: number[],
  best: number | undefined,
  goal: number | null,
  box: Box,
): (px: number) => number {
  const low = Math.min(best ?? Infinity, goal ?? Infinity, ...values) * 0.94;
  const high = Math.max(low * 1.7, ...values);
  // In a low window the star needs more of the room.
  const share = box.h < 300 ? 0.25 : 0.33;
  return (px) => (box.wide ? 28 : 22) + (Math.log(px / low) / Math.log(high / low)) * box.h * share;
}

const ground =
  (values: number[], lift: (box: Box) => (px: number) => number): Height =>
  (x, box) =>
    through(values.map(lift(box)), box)(x);

/** Two threads from the star's sides down to the ground, and the width between them. */
function Gauge({ box, px, looks, over }: { box: Box; px: number | undefined; looks?: number | null; over: Height }) {
  if (px == null) return null;
  const { x, y } = starAt(box);
  const r = Math.max(5, (((looks ?? px) / 2) * reach(box)) / spanFor(px));
  const foot = Math.min(y + r + (box.wide ? 44 : 30), box.h - over(x, box) - 14);
  const [a, b] = [tidy(x - r), tidy(x + r)];
  const tip = Math.min(7, r - 1);
  return (
    <>
      <path
        className="fine"
        d={`M${a} ${tidy(y - r * 0.6)}V${tidy(foot + 9)}M${b} ${tidy(y - r * 0.6)}V${tidy(foot + 9)}`}
      />
      <path
        className="fine"
        d={`M${a} ${tidy(foot)}H${b}M${a + tip} ${tidy(foot - 5)}L${a} ${tidy(foot)}l${tip} 5M${b - tip} ${tidy(foot - 5)}L${b} ${tidy(foot)}l${-tip} 5`}
      />
    </>
  );
}

function Trace({
  box,
  values,
  best,
  goal,
  lift,
  seconds,
}: {
  box: Box;
  values: number[];
  best?: number;
  goal?: Goal | null;
  lift: (px: number) => number;
  seconds?: number;
}) {
  const [left, right] = [box.m, box.w - box.m];
  const first = values[0];
  const last = values.at(-1);
  if (first == null || last == null) return null;
  const say = (px: number) => `${px < 99.95 ? px.toFixed(1) : Math.round(px)} px`;
  const line = best != null ? tidy(box.h - lift(best)) : null;
  // How far there is still to go. Close to it the star itself is the thing to watch.
  const floor = goal != null && lift(best ?? last) - lift(goal.px) > 34 ? tidy(box.h - lift(goal.px)) : null;
  return (
    <>
      {first > last * 1.15 && (
        <text className="tx big sky" x={left} y={tidy(box.h - lift(first) - 13)}>
          {say(first)}
        </text>
      )}
      {line != null && best != null && (
        <>
          <line className="dash" x1={left} x2={right} y1={line} y2={line} />
          <text className="tx ink" x={left} y={line + (box.wide ? 22 : 17)}>{`Best so far ${say(best)}`}</text>
        </>
      )}
      {goal != null && floor != null && (
        <>
          <line className="dash" x1={left} x2={right} y1={floor} y2={floor} />
          <text className="tx ink" x={right} y={floor - 7} textAnchor="end">
            {`${goal.words} ${say(goal.px)}`}
          </text>
        </>
      )}
      <line className="base" x1={left} x2={right} y1={box.h} y2={box.h} />
      <text className="tx" x={left} y={labelY(box)}>
        {seconds != null ? `${length(seconds)} ago` : "When you began"}
      </text>
      <text className="tx strong" x={right} y={labelY(box)} textAnchor="end">
        Now
      </text>
      <NowDot x={right} up={lift(last)} box={box} />
    </>
  );
}

export function Figure({ value, about }: { value: number | null; about?: boolean }) {
  const kind = about ? "figure about" : "figure";
  // Before the first reading it only keeps its place, so that nothing jumps when the number comes.
  if (value == null)
    return (
      <p className={kind} aria-hidden="true">
        <b>&nbsp;</b>
      </p>
    );
  const text =
    about || value >= 99.95 ? String(about ? Math.round(value / 10) * 10 : Math.round(value)) : value.toFixed(1);
  return (
    <p className={kind} aria-label={`${about ? "About " : ""}${text} pixels wide`}>
      {about && <span>About </span>}
      <b>{text}</b>
      <span>px wide</span>
    </p>
  );
}

function Sound({ star }: { star: FocusStar }) {
  const on = useSound();
  if (typeof AudioContext === "undefined" || star.px == null) return null;
  return (
    <button className="quiet" aria-label="Sound" aria-pressed={on} onClick={toggleSound}>
      {on ? "Sound on" : "Sound"}
    </button>
  );
}
