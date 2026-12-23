// A mosaic of one target: its panels on the star chart, each with the time it gets. A tap on one gives it less, or
// leaves it out. From here it goes on tonight's list, like any other target.
import type { ReactNode } from "react";
import { listed, relist, takeOff } from "../actions";
import type { Night } from "../console";
import { camera, type View } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, type Box } from "../look/edge";
import { stretch } from "../parts/hill";
import { Panels } from "../parts/Panels";
import { Step } from "../parts/Pick";
import { across, Hours, NowDot } from "../parts/scale";
import { gridFor, longer, MOST_PANELS, panels, partOf, sized, stepOf, tapped, type Grid } from "../mosaic";
import { visit, type Place } from "../place";
import { mosaicId, share, type Turn, type Want, type Wanted } from "../several";
import type { Sight } from "../sky/sights";
import { setUi, type Ui } from "../ui";
import { apart, clock, count, span } from "../words";
import { chooseSlots, frameOf, sightOf, terms } from "./Choose";
import { windows } from "./Night";

/** Room for the words along the foot of the chart. */
const floor = (box: Box) => (box.wide ? 18 : 8);

/** How many panels there is room for on the list beside what else is on it. */
const room = (list: Wanted[], id: string) =>
  MOST_PANELS - list.reduce((sum, w) => (w.id === id ? sum : sum + (w.grid != null ? panels(w.grid) : 1)), 0);

/** A target's mosaic as it stands: on tonight's list, being put together, or the way the page would begin it. */
export function mosaicOf(n: Night, ui: Ui, sight: Sight): (Wanted & { grid: Grid }) | null {
  const id = mosaicId(sight.id);
  const kept = listed(n).find((w) => w.id === id) ?? (ui.mosaic?.id === id ? ui.mosaic : null);
  if (kept?.grid != null) return { ...kept, grid: kept.grid };
  const frame = frameOf(n);
  // How far apart they are goes by the size of the frame. And a planet has no surroundings.
  if (frame == null || sight.kind === "planet") return null;
  return { id, grid: gridFor(sight, stepOf(frame), room(listed(n), id)) };
}

export function mosaicSlots(n: Night, ui: Ui, place: Place): Slots {
  const at = terms(n);
  const sight = place.target != null ? sightOf(place.target, n.now) : null;
  const made = sight != null ? mosaicOf(n, ui, sight) : null;
  if (!camera(n) || at?.night == null || sight == null || made == null)
    return chooseSlots(n, ui, { ...place, stage: "choose" });
  const { id, grid } = made;
  const list = listed(n);
  const on = list.some((w) => w.id === id);
  const from = Math.max(n.now, at.night.set);
  const wants = windows(on ? list : [...list, made], n, at, from);
  const want = wants.find((w) => w.id === id)!;
  const turn = share(wants, from).find((t) => t.id === id)!;
  const each = turn.each!;
  const change = (mosaic: Wanted) => (on ? relist(list.map((w) => (w.id === id ? mosaic : w))) : setUi({ mosaic }));
  const view = mosaicView(sight, turn, { on, first: list.length === 0, low: want.until <= from });
  const hours = stretch(at.night, n.now);
  return {
    scene: `mosaic ${id}`,
    turn: "you",
    sheet: "rows",
    view,
    onMain: () => {
      if (turn.start == null && !on) return visit("choose");
      if (!on) relist([...list, made]);
      setUi({ picked: id, mosaic: null });
      visit("night");
    },
    picture: (box) => (
      <Panels
        grid={grid}
        sight={sight}
        box={box}
        floor={floor(box)}
        square={(i) => squareOf(grid, i, turn)}
        onTap={(i) => change({ ...made, grid: tapped(grid, i, each) })}
      />
    ),
    caption: (
      <span>
        {count(panels(grid), "panel")}, {coverOf(grid)}
      </span>
    ),
    edge: flat,
    marks: (box) => <Tonight box={box} hours={hours} now={n.now} want={want} turn={turn} />,
    work: (
      <Sides
        grid={grid}
        each={each}
        room={room(list, id)}
        onGrid={(columns, rows) => change({ ...made, grid: sized(grid, columns, rows) })}
        onEach={(own) => {
          const { subs: _, ...rest } = made;
          change({ ...rest, own });
        }}
        aside={
          on ? (
            <button className="quiet" onClick={() => takeOff((w) => w.id === id)}>
              Take it off the list
            </button>
          ) : (
            <button className="quiet" onClick={() => visit("choose", sight.id)}>
              Just one frame
            </button>
          )
        }
      />
    ),
  };
}

/** How much of the sky it covers. */
export const coverOf = ({ columns, rows, step }: Grid) => `${apart(columns * step * 60)} × ${apart(rows * step * 60)}`;

/** What one panel gets, for its square. */
export function squareOf(grid: Grid, i: number, { each = 0, subs }: Turn) {
  const less = grid.less[i];
  if (less === "out") return { words: "Out", as: "out" };
  if (less === "done") return { words: "Done", as: "done" };
  if (subs != null) {
    const photos = Math.ceil(less === "half" ? subs / 2 : less === "stars" ? subs / 4 : subs);
    return { words: count(photos, "photo"), short: String(photos), as: less };
  }
  const seconds = partOf(less, each);
  return { words: span(seconds), short: String(Math.round(seconds / 60)), as: less };
}

function mosaicView(
  sight: Sight,
  { grid, fit = 0, start, end }: Turn,
  { on, first, low }: { on: boolean; first: boolean; low: boolean },
): View {
  const named = sight.name !== "" && sight.name !== sight.id;
  const title = named ? { title: sight.name, tag: `${sight.id} mosaic` } : { title: `${sight.id} mosaic` };
  const marks = Object.values(grid!.less);
  const all = panels(grid!);
  const out = marks.filter((less) => less === "out").length;
  // Left out, a corner is the first thing one sees missing.
  const gap = out > 0 ? `${out > 1 ? `${out} left out` : "One left out"} can leave a gap in the picture. ` : "";
  const which = marks.includes("done") ? `he ${all} left` : out > 0 ? `he other ${all}` : `he ${all}`;
  const done = `are done by ${clock(end ?? 0)}.`;
  const line =
    start == null
      ? low
        ? "It's too low for the rest of tonight."
        : "The others on tonight's list leave no time for it."
      : fit < all
        ? `${gap}${fit} of t${which} fit tonight. The rest can wait for another night.`
        : gap !== ""
          ? `${gap}T${which} ${done}`
          : `${marks.includes("done") ? `T${which}` : `All ${all}`} ${done} Tap one to give it less time, or to leave it out.`;
  return {
    ...title,
    line,
    tone: start == null ? "warn" : "plain",
    main: {
      deed: "go.choose",
      label: on
        ? "Tonight's list"
        : start == null
          ? "Another target"
          : first
            ? "Plan it for tonight"
            : "Add to the list",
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
      {turn.start != null && <path className="plan" d={`M${x(turn.start)} ${box.h}H${x(Math.min(to, turn.end!))}`} />}
      <NowDot x={x(Math.max(from, now))} box={box} />
    </>
  );
}

/** How many panels each way, and how long each of them gets. */
function Sides({
  grid,
  each,
  room,
  onGrid,
  onEach,
  aside,
}: {
  grid: Grid;
  each: number;
  room: number;
  onGrid: (columns: number, rows: number) => void;
  onEach: (seconds: number) => void;
  aside: ReactNode;
}) {
  const { columns, rows } = grid;
  const to = (columns: number, rows: number) =>
    columns < 1 || rows < 1 || columns * rows < 2 || columns * rows > room ? null : () => onGrid(columns, rows);
  const [less, more] = [longer(grid, each, false), longer(grid, each, true)];
  return (
    <div className="sides">
      <Step
        now={`${columns} across`}
        less="One column less"
        more="One column more"
        onLess={to(columns - 1, rows)}
        onMore={to(columns + 1, rows)}
      />
      <Step
        now={`${rows} down`}
        less="One row less"
        more="One row more"
        onLess={to(columns, rows - 1)}
        onMore={to(columns, rows + 1)}
      />
      <Step
        now={`${span(each)} each`}
        less="Less time for each"
        more="More time for each"
        onLess={less == null ? null : () => onEach(less)}
        onMore={more == null ? null : () => onEach(more)}
      />
      {aside}
    </div>
  );
}
