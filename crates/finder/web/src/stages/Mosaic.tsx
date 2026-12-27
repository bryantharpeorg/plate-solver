// A mosaic of one target: its panels on the star chart, each with the time it gets. A tap on one gives it less, or
// leaves it out. From here it goes on tonight's list, like any other target.
import { useEffect, type ReactNode } from "react";
import { leftOver, listed, mine, relist } from "../actions";
import { askLaid, soughtLaid, type Night } from "../console";
import { camera, type View } from "../guide";
import type { Slots } from "../look/Frame";
import { lying, proposal, question, questionFor, sizeOf, type Lying } from "../laid";
import { flat, type Box } from "../look/edge";
import { stretch } from "../parts/hill";
import { StarsAt, frameOn } from "../parts/Chart";
import { Panels } from "../parts/Panels";
import { Step } from "../parts/Pick";
import { across, Hours, NowDot } from "../parts/scale";
import { framed } from "../framing";
import {
  broughtBack,
  finished,
  gridFor,
  LEAST_S,
  longer,
  MOST_PANELS,
  MOST_S,
  numbers,
  panels,
  partOf,
  partOfNight,
  restOf,
  sized,
  tapped,
  type Grid,
} from "../mosaic";
import { visit, type Place } from "../place";
import { plainly, positionOf } from "../position";
import { mosaicId, panelled, places, share, sunk, wholes, type Turn, type Want, type Wanted } from "../several";
import type { Sight } from "../sky/sights";
import { setUi, type Ui } from "../ui";
import { clock, count, span } from "../words";
import { chooseSlots, frameOf, sightOf, terms } from "./Choose";
import { sharedOut, windows } from "./Night";

/** Room for the words along the foot of the chart. */
const floor = (box: Box) => (box.wide ? 18 : 8);

/** The most nights a mosaic is asked for. */
const MOST_NIGHTS = 20;
/** The least a night is worth to a panel, for the light of one to be offered over two. */
const HALF_S = 600;

/** How many panels there is room for on the list beside what else is on it. */
const room = (list: Wanted[], id: string) => MOST_PANELS - places(list.filter((w) => w.id !== id));

/**
 * Whether a target can be a mosaic. A planet has no surroundings, and of a place without a name of its own, or one that
 * somebody has framed, the console makes none. Nor does the page before it knows the size of the frame.
 */
export const mosaicable = (n: Night, sight: Sight) =>
  frameOf(n) != null && sight.kind !== "planet" && positionOf(sight.id) == null && framed(sight.id) == null;

/** One that the console has finished on its grid: it can be given another night (101 US10-S4). */
function doneOn(n: Night, id: string): Wanted | undefined {
  if (n.plan?.state !== "ended") return undefined;
  const made = wholes(n.plan, n.now).find(({ want }) => want.id === id);
  const grid = made?.want.grid;
  if (made == null || grid == null || grid.step) return undefined;
  const items = made.items.map((i) => n.plan!.items[i]!);
  if (!items.every(finished)) return undefined;
  return { ...made.want, grid: { ...grid, finished: items.map((i) => i.panel!.number) } };
}

/**
 * A target's mosaic as it stands: on tonight's list, being put together, finished on the console's last list, or the
 * way the page would begin it. That one takes the console's cell, so there is none before the console has said it.
 */
export function mosaicOf(n: Night, ui: Ui, sight: Sight): (Wanted & { grid: Grid }) | null {
  const id = mosaicId(sight.id);
  const kept = listed(n).find((w) => w.id === id) ?? (ui.mosaic?.id === id ? ui.mosaic : doneOn(n, id));
  if (kept?.grid != null) return { ...kept, grid: kept.grid };
  if (!mosaicable(n, sight)) return null;
  // Two are the least a mosaic has: the cell is what is asked for here, and it goes by the time and not the number.
  const now = Math.max(n.now, terms(n)?.night?.set ?? n.now);
  soughtLaid(question({ around: sight.id, columns: 2, rows: 1 }, now));
  const said = proposal(n.laid, sight.id)?.grid;
  if (said == null) return null;
  const cell = { angle: said.angle_deg, step: said.step_arcmin, fixed: false };
  return { id, grid: gridFor(sight, cell, frameOf(n)!, room(listed(n), id)) };
}

/** Asks the console once the taps have stopped for a quarter of a second, and again until it has answered. */
function Asking({ path, turn }: { path: string; turn: number }) {
  useEffect(() => {
    let timer = window.setTimeout(async function again() {
      if (!(await askLaid(path))) timer = window.setTimeout(again, 5000);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [path, turn]);
  return null;
}

/** The star chart and nothing to press, for as long as the console has not said how the panels would lie. */
function waitingSlots(n: Night, sight: Sight): Slots {
  const frame = frameOf(n)!;
  const step = (of: string, less: string, more: string) => (
    <Step now={`– ${of}`} less={less} more={more} onLess={null} onMore={null} />
  );
  return {
    scene: `mosaic ${mosaicId(sight.id)}`,
    turn: "you",
    sheet: "rows",
    view: {
      ...titleOf(sight),
      line: "Working out how the panels would lie.",
      tone: "plain",
      main: { deed: "go.choose", label: listed(n).length === 0 ? "Plan it for tonight" : "Add to the list" },
      more: [],
    },
    off: true,
    picture: (box) => {
      const at = frameOn(box, floor(box), frame, sight, true);
      const name = `The stars around ${sight.name || plainly(sight.id)}`;
      return <StarsAt sight={sight} box={box} at={[at.x + at.w / 2, at.y + at.h / 2]} scale={at.scale} label={name} />;
    },
    caption: <span>Star chart</span>,
    edge: flat,
    work: (
      <div className="sides">
        {step("across", "One column less", "One column more")}
        {step("down", "One row less", "One row more")}
        {step("each", "Less time for each", "More time for each")}
        <button className="quiet" onClick={() => visit("choose", sight.id)}>
          Just one frame
        </button>
      </div>
    ),
  };
}

export function mosaicSlots(n: Night, ui: Ui, place: Place): Slots {
  const at = terms(n);
  const sight = place.target != null ? sightOf(place.target, n.now) : null;
  const made = sight != null ? mosaicOf(n, ui, sight) : null;
  if (!camera(n) || at?.night == null || sight == null) return chooseSlots(n, ui, { ...place, stage: "choose" });
  if (made == null)
    return mosaicable(n, sight) ? waitingSlots(n, sight) : chooseSlots(n, ui, { ...place, stage: "choose" });
  const { id, grid } = made;
  const list = listed(n);
  const on = list.some((w) => w.id === id);
  const from = Math.max(n.now, at.night.set);
  const [want] = windows([made], n, at, from) as [Want];
  const turns = on ? sharedOut(n, ui, at).shown : share(windows([...list, made], n, at, from), from);
  const turn = turns.find((t) => t.id === id)!;
  const each = turn.each!;
  const change = (mosaic: Wanted) => (on ? relist(list.map((w) => (w.id === id ? mosaic : w))) : setUi({ mosaic }));
  const nights = grid.nights ?? 1;
  // Every one that is photographed has had all of its nights.
  const over = numbers(grid).every(
    (i) => partOf(grid.less[i], each) * partOfNight(grid, i) === 0 || grid.finished?.includes(i) === true,
  );
  // It still has a night to come, though none of this one.
  const waits = turn.nightDone === true && !over;
  const view = mosaicView(sight, turn, {
    on,
    first: list.length === 0,
    low: sunk([want], from).length > 0,
    over,
    waits,
  });
  const hours = stretch(at.night, n.now);
  // For the time the panels take, from the first of them to the last.
  const asks = !grid.step && !grid.laid?.fixed ? questionFor(grid, turn, from) : null;
  // What a list that has ended says of a grid that was never fixed was laid for another time than tonight's. What the
  // console's list says was laid for that list, and not for one that has been changed here since.
  const lies = lying(n.laid, grid, n.plan?.state === "ended" || mine(n) ? null : n.plan, asks)!;
  const { subs: _, ...unsubbed } = made;
  // One night can be taken as two of half the time each, where that is still worth it for every panel (101 FR-031).
  const halves =
    asks != null &&
    nights === 1 &&
    turn.subs == null &&
    turn.start != null &&
    numbers(grid).every((i) => partOf(grid.less[i], LEAST_S) === 0 || partOf(grid.less[i], each / 2) >= HALF_S)
      ? { ...unsubbed, own: each / 2, grid: { ...grid, nights: 2, halved: true } }
      : null;
  const others = list.filter((w) => w.id !== id);
  const inTwo = halves && share(windows([...others, halves], n, at, from), from).find((t) => t.id === id)!;
  const asksHalved = inTwo?.start != null ? questionFor(grid, inTwo, from) : null;
  // Two are offered where the same light then makes a much larger picture.
  const [one, two] = [asks, asksHalved].map((path) => (path != null ? n.laid[path]?.covers_arcmin : undefined));
  const larger = one != null && two != null && two[0] * two[1] >= 1.25 * one[0] * one[1] ? sizeOf(two) : null;
  const rendered = Math.round(n.imaging?.relation?.turn_deg ?? -1);
  return {
    scene: `mosaic ${id}`,
    turn: "you",
    // The nights take a row or two under the sides and the time.
    sheet: "more",
    view,
    onMain: () => {
      if (turn.start == null && !on && !waits) return visit("choose");
      if (!on) relist([...list, made]);
      setUi({ picked: id });
      visit("night");
    },
    picture: (box) => (
      <Panels
        grid={grid}
        lies={lies}
        sight={sight}
        box={box}
        floor={floor(box)}
        square={(i) => squareOf({ ...made, goesOn: leftOver(n) }, i, turn)}
        // Of a mosaic whose nights the console counts, it keeps count of what each panel has, whatever it is asked.
        onTap={(i) => change({ ...made, grid: tapped(grid, i, each, grid.counted ? undefined : made.had?.[i]) })}
      />
    ),
    caption: (
      <span>
        Mosaic of {count(panels(grid), "panel")}
        {lies.covers && `, ${coverOf(lies)}`}
      </span>
    ),
    edge: flat,
    marks: (box) => <Tonight box={box} hours={hours} now={n.now} want={want} turn={turn} />,
    work: (
      <>
        {asks != null && <Asking key="now" path={asks} turn={rendered} />}
        {asksHalved != null && <Asking key="halved" path={asksHalved} turn={rendered} />}
        <Sides
          grid={grid}
          fixed={!over && (grid.finished != null || made.had != null || Object.keys(grid.sofar ?? {}).length > 0)}
          each={each}
          words={turn.subs != null ? count(turn.subs, "photo") : span(each)}
          room={room(list, id)}
          // Other places in the sky, for the console to lay: drawn in the cell there is until it has.
          onGrid={(columns, rows) => {
            const laid = { angle: lies.angle, step: lies.cell, fixed: false };
            const { had: _, ...rest } = made;
            change({ ...rest, grid: { ...sized(grid, columns, rows), step: 0, laid } });
          }}
          onEach={(own) => change({ ...unsubbed, own })}
          onNights={(to) => {
            const { nights: _, finished: done, ...rest } = grid;
            // With a night more, a panel that has had all of the others has one to come.
            const back = to > nights && grid.counted === true;
            const still = !back && done != null ? { finished: done } : {};
            const less = back ? broughtBack(grid) : grid.less;
            change({ ...made, grid: { ...rest, ...still, less, ...(to > 1 && { nights: to }) } });
          }}
          offer={larger}
          onOffer={() => change(halves!)}
          onOneNight={
            grid.halved && nights === 2
              ? () => {
                  const { nights: _, halved: __, ...rest } = grid;
                  change({ ...unsubbed, own: Math.min(MOST_S, 2 * each), grid: rest });
                }
              : null
          }
          aside={
            !on && (
              <button className="quiet" onClick={() => visit("choose", sight.id)}>
                Just one frame
              </button>
            )
          }
        />
      </>
    ),
  };
}

/** The size of the clean picture, as far as it is known. */
export const coverOf = ({ covers }: Lying) => (covers == null ? "" : `at least ${sizeOf(covers)} clean`);

/** What one panel gets, for its square. With a plus where that comes on top of what it has from another night. */
export function squareOf(of: Pick<Want, "had" | "goesOn"> & { grid: Grid }, i: number, { each = 0, subs }: Turn) {
  const less = of.grid.less[i];
  if (less === "out") return { words: "Out", as: "out" };
  if (less === "done") return { words: "Done", short: "", as: "done" };
  if (subs != null) {
    const photos = Math.ceil(less === "half" ? subs / 2 : less === "stars" ? subs / 4 : subs);
    return { words: count(photos, "photo"), short: String(photos), as: less };
  }
  const { grid, had } = panelled(of, each);
  const night = partOfNight(grid, i);
  const seconds = restOf(grid.less[i], each, had?.[i], night);
  if (seconds === 0) {
    const { nights = 1, sofar } = grid;
    // One that has had its time of this night, and has more to come, says what it has of all of them (101 US10-S6).
    const got = night > 0 && nights > 1 && !grid.finished?.includes(i) ? sofar?.[i] : undefined;
    if (got != null) {
      const words = `${span(got)} of ${span(partOf(grid.less[i], each) * nights)}`;
      return { words, short: String(Math.round(got / 60)), as: less };
    }
    // Of a grid the console keeps count, and what has all of its time is done.
    return { words: "Done", short: "", as: "done" };
  }
  const plus = of.had?.[i] != null ? "+" : "";
  return { words: `${plus}${span(seconds)}`, short: `${plus}${Math.round(seconds / 60)}`, as: less };
}

/** What the page calls the target, with its short name beside a long one. */
const titleOf = (sight: Sight) =>
  sight.name !== "" && sight.name !== sight.id ? { title: sight.name, tag: sight.id } : { title: sight.id };

function mosaicView(
  sight: Sight,
  { grid, fit = 0, start, end, each = 0, subs }: Turn,
  { on, first, low, over, waits }: { on: boolean; first: boolean; low: boolean; over: boolean; waits: boolean },
): View {
  const title = titleOf(sight);
  const marks = Object.values(grid!.less);
  const all = panels(grid!);
  const nights = grid!.nights ?? 1;
  const begun = marks.includes("done");
  const out = marks.filter((less) => less === "out").length;
  // Left out, a corner is the first thing one sees missing.
  const gap = out > 0 ? `${out > 1 ? `${out} left out leave holes` : "One left out leaves a hole"}. ` : "";
  const by = `done by ${clock(end ?? 0)}.`;
  const hint = marks.includes("stars")
    ? "A quarter of the time is mostly for a panel's stars."
    : "Tap one to give it less time, or to leave it out.";
  // What the nights come to, of photos where it was asked for by those.
  const [a, sum] =
    subs != null ? [count(subs, "photo"), count(subs * nights, "photo")] : [span(each), span(each * nights)];
  const byNights = `${gap}${a} a night for each panel, ${sum} in ${nights} nights. Every night at about the same hours.`;
  const line = over
    ? "All its panels are done."
    : waits
      ? nights > 1
        ? byNights
        : "All its panels have had their time for tonight."
      : start == null
        ? low
          ? "It's too low for the rest of tonight."
          : "The others on tonight's list leave no time for it."
        : fit === 0
          ? all > 1
            ? "None of them fits tonight. Give each less time."
            : "It doesn't fit tonight. Give it less time."
          : fit < all
            ? `${gap}${fit} of the ${all}${begun ? " left" : ""} ${fit > 1 ? "fit" : "fits"} tonight.${gap === "" ? " The rest can wait for another night." : ""}`
            : nights > 1
              ? byNights
              : all === 1
                ? `${gap}The ${begun ? "last" : "other"} one is ${by}`
                : gap !== ""
                  ? `${gap}The ${begun ? `${all} left` : `other ${all}`} are ${by}`
                  : `${begun ? `The ${all} left` : all === 2 ? "Both" : `All ${all}`} are ${by} ${hint}`;
  const nothing = start == null && !waits;
  return {
    ...title,
    line,
    tone: nothing && !over ? "warn" : "plain",
    main: {
      deed: "go.choose",
      label: on ? "Tonight's list" : nothing ? "Another target" : first ? "Plan it for tonight" : "Add to the list",
    },
    more: [],
  };
}

/** The night, how much of it the target is up for, and in yellow what this takes of it. */
function Tonight({
  box,
  hours: [from, to],
  now,
  want,
  turn,
}: {
  box: Box;
  hours: [number, number];
  now: number;
  want: Want;
  turn: Turn;
}) {
  const x = across(from, to, box);
  return (
    <>
      <Hours from={from} to={to} box={box} />
      {want.until > want.from && (
        <line className="span" x1={x(want.from)} x2={x(Math.min(to, want.until))} y1={box.h} y2={box.h} />
      )}
      {(turn.parts ?? (turn.start != null ? [{ start: turn.start, end: turn.end! }] : [])).map((part) => (
        <path key={part.start} className="plan" d={`M${x(part.start)} ${box.h}H${x(Math.min(to, part.end))}`} />
      ))}
      <NowDot x={x(Math.max(from, now))} box={box} />
    </>
  );
}

/** How many panels each way, how long each of them gets a night, and on how many nights. */
function Sides({
  grid,
  fixed,
  each,
  words,
  room,
  onGrid,
  onEach,
  onNights,
  offer,
  onOffer,
  onOneNight,
  aside,
}: {
  grid: Grid;
  /** Some of its panels have been photographed. Those of another size are other places in the sky. */
  fixed: boolean;
  each: number;
  /** The same as it is said: it may have been asked for by its number of photos. */
  words: string;
  room: number;
  onGrid: (columns: number, rows: number) => void;
  onEach: (seconds: number) => void;
  onNights: (nights: number) => void;
  /** The size of the picture that two nights of half the time would make, where that is offered. */
  offer: string | null;
  onOffer: () => void;
  onOneNight: (() => void) | null;
  aside: ReactNode;
}) {
  const all = grid.columns * grid.rows;
  const to = (columns: number, rows: number) => {
    const size = columns * rows;
    return fixed || size < 2 || (size > room && size > all) ? null : () => onGrid(columns, rows);
  };
  const [less, more] = [longer(grid, each, false), longer(grid, each, true)];
  const nights = grid.nights ?? 1;
  return (
    <div className="sides">
      <Step
        now={`${grid.columns} across`}
        less="One column less"
        more="One column more"
        onLess={to(grid.columns - 1, grid.rows)}
        onMore={to(grid.columns + 1, grid.rows)}
      />
      <Step
        now={`${grid.rows} down`}
        less="One row less"
        more="One row more"
        onLess={to(grid.columns, grid.rows - 1)}
        onMore={to(grid.columns, grid.rows + 1)}
      />
      <Step
        now={`${words} each`}
        less="Less time for each"
        more="More time for each"
        onLess={less == null ? null : () => onEach(less)}
        onMore={more == null ? null : () => onEach(more)}
      />
      {nights > 1 && (
        <Step
          now={count(nights, "night")}
          less="One night less"
          more="One more night"
          onLess={() => onNights(nights - 1)}
          onMore={nights < MOST_NIGHTS ? () => onNights(nights + 1) : null}
        />
      )}
      {aside}
      {nights === 1 && (
        <button className="quiet" onClick={() => onNights(2)}>
          One more night
        </button>
      )}
      {onOneNight != null && (
        <button className="quiet" onClick={onOneNight}>
          All in one night
        </button>
      )}
      {offer != null && (
        <button className="quiet" onClick={onOffer}>
          The same light over two nights: {offer}
        </button>
      )}
    </div>
  );
}
