// Turning the focuser. The star close up, how wide it is in figures that read from across
// the yard, and its last half minute as the ground falling away to the right.
import type { FocusStar } from "../api";
import { finderAid, type Night } from "../console";
import { bestBefore, camera, finderFocusView, focusView, inPixels, lastPhoto, paused, running } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, through, tidy, type Box, type Height } from "../look/edge";
import { cover, Photo } from "../look/Photo";
import { finderSize, FinderView, LiveSince, softScale, SoftView } from "../parts/Finder";
import { labelY, NowDot } from "../parts/scale";
import { lastRough, reach, RoughView, spanFor, starAt, StarView } from "../parts/Star";
import { toggleSound, useSound } from "../parts/sound";
import { bestOf, settling, softest, widthNow } from "../soft";
import { getUi } from "../ui";
import { course, narrowest, shownOf, widthsOf, type Widths } from "../width";
import { span as length } from "../words";

/** The last there was to see of the star, which the console forgets as soon as it is done with it. */
let last: { since: number; slots: Slots } | null = null;
/** The photo that the last look over the whole field begins with. Those after it are of one part, and not to be seen. */
let whole: { since: number; photo: string } | null = null;

export function focusSlots(n: Night): Slots {
  if (finderAid(n) || !camera(n)) return finderSlots(n);
  // A photograph's own check changes nothing here: nobody turns anything for it.
  const aid = n.imaging?.focus?.aid?.check ? undefined : n.imaging?.focus?.aid;
  // What a photograph asks takes a second line, and its buttons a second row. The picture is the same size all through.
  const asks = paused(n) ? "more" : undefined;
  const base: Slots = {
    scene: "finder",
    turn: "you",
    sheet: asks ?? "low",
    bare: true,
    // What goes on by itself after the last look moves the telescope, so it can be called off.
    loud: n.look?.here && n.look.on,
    view: focusView(n, n.rings),
    picture: (box) => <FinderView box={box} />,
    caption: <LiveSince n={n} />,
  };
  const frame = lastPhoto(n);
  if (aid?.field && frame?.preview != null) whole = { since: aid.since, photo: frame.preview };
  const over = aid == null || aid.state === "ended";
  const photo =
    frame?.preview ??
    (whole != null && whole.since === aid?.since ? whole.photo : undefined) ??
    // While it photographs, one stays until the next is in.
    (over && running(n) != null ? n.photos.on?.src : undefined);
  // The star stays until there is a photo of the whole picture to put in its place, or something else entirely.
  if (aid?.field && frame != null && photo == null && last?.since === aid.since)
    return { ...last.slots, view: base.view, caption: <span>One star, close up</span>, aside: undefined };
  // Once it is over, the photo the sharpness was read from is the best evidence of it.
  if (over || aid.field)
    return photo == null
      ? base
      : {
          ...base,
          scene: "whole",
          picture: (box) => (
            <Photo
              src={photo}
              alt="The camera's last photo"
              place={cover(box, { turn: true, over: getUi().upright })}
            />
          ),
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
      sheet: asks,
      bare: false,
      picture: (box) => <StarView box={box} star={star} since={aid.since} frame={n.imaging?.frame} />,
      caption: <span>One star, close up, live</span>,
      edge: ground(values, lift),
      marks: (box) => (
        <>
          <Gauge box={box} width={closeUp(box, star.px, n.looks)} over={ground(values, lift)} />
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
      sheet: asks,
      bare: values.length < 2,
      picture: (box) => (
        <RoughView box={box} frame={aid.rough_frame!} sensor={n.imaging?.camera?.width ?? 6248} since={aid.since} />
      ),
      caption: <span>{width != null ? "The brightest star, live" : "The whole field, live"}</span>,
      edge: values.length > 1 ? ground(values, lift) : flat,
      marks: (box) =>
        values.length > 1 && lastRough() != null ? (
          <>
            <Gauge box={box} width={closeUp(box, width)} over={ground(values, lift)} />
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
  const aid = finderAid(n) ? n.finder : null;
  const px = aid != null ? widthNow(n.finderTurned, aid) : null;
  const values = aid != null ? n.finderTurned.all : [];
  const drawn = values.length > 1;
  // The ground is only at its lowest once the stars are as small as this lens makes them, so its height is the way to go.
  const lift = (box: Box) => rise(values, undefined, 2, box);
  const best = aid != null && px != null ? bestOf(n.finderTurned, aid, px) : undefined;
  const { w: sensor } = finderSize(n);
  // The last width stays on show while the stars get a shorter exposure.
  const kept = n.relit === "shorter" ? values.at(-1) : undefined;
  const slots: Slots = {
    scene: "finder",
    turn: "you",
    bare: !drawn,
    view: finderFocusView(n, n.finder),
    picture: (box) => <FinderView box={box} turning={aid != null ? { sensor } : undefined} />,
    caption: <LiveSince n={n} />,
    edge: drawn ? ground(values, lift) : flat,
    marks: (box) => (drawn ? <Trace box={box} values={values} best={best} lift={lift(box)} rough={15} /> : null),
    work: aid != null ? <Figure value={px ?? kept ?? null} /> : null,
  };
  // The console measures the stars itself, or is about to.
  if (aid == null || px != null || n.relit === "shorter" || settling(n, aid)) return slots;
  const { soft } = n.finderTurned;
  const width = softest(soft);
  return {
    ...slots,
    scene: "soft",
    picture: (box) => <SoftView box={box} sensor={sensor} />,
    caption: <LiveSince n={n} live={`${width != null ? "One star, close up" : "The whole field"}, every 5 seconds`} />,
    marks: (box) => (
      <>
        {width != null && soft.at(-1) != null && (
          <Gauge box={box} width={width * softScale(box, sensor, width)} over={ground(values, lift)} />
        )}
        {slots.marks!(box)}
      </>
    ),
    work: <Figure value={width} about />,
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

/** How wide the camera's star is on the screen, close up. */
const closeUp = (box: Box, px: number | undefined, looks?: number | null) =>
  px != null ? ((looks ?? px) * reach(box)) / spanFor(px) : null;

/** Two threads from the star's sides down to the ground, and the width between them. */
function Gauge({ box, width, over }: { box: Box; width: number | null; over: Height }) {
  if (width == null) return null;
  const { x, y } = starAt(box);
  const r = Math.max(5, width / 2);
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
  rough,
}: {
  box: Box;
  values: number[];
  best?: number;
  goal?: Goal | null;
  lift: (px: number) => number;
  seconds?: number;
  /** Wider than this they were read from a picture, and are only about right. */
  rough?: number;
}) {
  const [left, right] = [box.m, box.w - box.m];
  const last = values.at(-1);
  if (last == null) return null;
  const say = (px: number) => `${px < 99.95 ? px.toFixed(1) : Math.round(px)} px`;
  const line = best != null ? tidy(box.h - lift(best)) : null;
  // Where there is no room below its line, it stands on it.
  const under = best != null && lift(best) < 20 ? -7 : box.wide ? 22 : 17;
  // Whoever turned the wrong way first made a peak there, and its label stands on it.
  const wide = box.wide ? 64 : 54;
  const high = Math.max(...values.slice(0, 1 + Math.floor(((values.length - 1) * wide) / (right - left))));
  const top = Math.max(lift(high), through(values.map(lift), box)(left + wide) - 6);
  // In the lowest of windows it would run into the caption.
  const peak = tidy(box.h - top - 13);
  // How far there is still to go. Close to it the star itself is the thing to watch.
  const floor = goal != null && lift(best ?? last) - lift(goal.px) > 34 ? tidy(box.h - lift(goal.px)) : null;
  return (
    <>
      {high > last * 1.15 && peak > 74 && (
        <text className="tx big sky" x={left} y={peak}>
          {rough != null && high > rough ? `${roughly(high)} px` : say(high)}
        </text>
      )}
      {line != null && best != null && (
        <>
          <line className="dash" x1={left} x2={right} y1={line} y2={line} />
          <text className="tx ink" x={left} y={line + under}>{`Best so far ${say(best)}`}</text>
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

/** What is only about right is said in whole pixels, or in tens of them. */
const roughly = (px: number) => String(px < 30 ? Math.round(px) : Math.round(px / 10) * 10);

export function Figure({ value, about }: { value: number | null; about?: boolean }) {
  const kind = about ? "figure about" : "figure";
  // Before the first reading it only keeps its place, so that nothing jumps when the number comes.
  if (value == null)
    return (
      <p className={kind} aria-hidden="true">
        <b>&nbsp;</b>
      </p>
    );
  const text = about ? roughly(value) : value >= 99.95 ? String(Math.round(value)) : value.toFixed(1);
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
