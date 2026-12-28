// On the way. The real sky with the tube's path across it, how far is left, and Stop.
import type { Night } from "../console";
import { besideWhich } from "../glow";
import {
  goingTo,
  IN_CHAT,
  inTheChat,
  knownAs,
  moveView,
  moving,
  planning,
  stirring,
  toGo,
  tube,
  wholeOf,
} from "../guide";
import type { Slots } from "../look/Frame";
import { tidy, type Box } from "../look/edge";
import { lookAt, SkyView } from "../parts/Sky";
import { labelY } from "../parts/scale";
import { plainly } from "../position";
import { project, type Area, type Look } from "../sky/map";
import { listName } from "../sky/nearby";
import { turn } from "../swing";
import { capital, degrees, join, span } from "../words";

interface Course {
  /** The target that it leads to, by the console's name for it. */
  of?: string;
  from: { alt: number; az: number };
  to: { alt: number; az: number };
  /** When it was first seen, and how far it had to turn and to tilt from there. */
  since: number;
  far: { turn: number; tilt: number };
  /** How far it had turned by then. */
  turned: number;
  /** It has come to a stand since. */
  stood?: boolean;
  /** When both motors were first where they were to go. */
  landed?: number;
}

/** From where to where, and how far to turn for that where it isn't the shorter way: all that is drawn of it. */
export type Ends = Pick<Course, "from" | "to"> & { wide?: number };
const wideOf = ({ from, to, wide }: Ends) => wide ?? turn(from.az, to.az);

let course: Course | null = null;

/** The move under way, from where it was first seen to where it is going. */
export function follow(n: Night): Course | null {
  const { destination: to, target_id: of } = n.session?.goto ?? {};
  const at = tube(n);
  if (course != null && !moving(n)) course.stood = true;
  if (to == null || at == null) return moving(n) ? course : null;
  const same =
    course != null &&
    course.of === of &&
    !(course.stood && moving(n)) &&
    Math.abs(turn(course.to.az, to.az_deg)) < 1.5 &&
    Math.abs(course.to.alt - to.alt_deg) < 1.5;
  const [rest, turned] = [toGo(n)!, n.swing?.turned ?? 0];
  if (!same) course = { of, from: at, to: { alt: to.alt_deg, az: to.az_deg }, since: n.now, far: rest, turned };
  // Which way round it goes shows only once it turns.
  if (moving(n)) course!.far = { ...course!.far, turn: rest.turn + turned - course!.turned };
  return course;
}

/**
 * Seconds left by the pace so far, once there is a pace to go by. Both motors run at once, each with its own way to
 * go, and the later one is the one to wait for.
 */
function left(n: Night, c: Course): number | null {
  const rest = toGo(n);
  const spent = n.now - c.since;
  if (rest == null || spent < 2.5) return null;
  let most = 0;
  for (const axis of ["turn", "tilt"] as const) {
    const [far, now] = [Math.abs(c.far[axis]), Math.abs(rest[axis])];
    if (far < 3 || now < 0.5) continue;
    if (far - now < 1.5) return null;
    most = Math.max(most, (now * spent) / (far - now));
  }
  // From then on it looks where it has landed. That is done in a moment, or takes as long as it takes.
  if (most === 0) c.landed ??= n.now;
  const more = 3 - (c.landed != null ? n.now - c.landed : 0);
  return more > 0 ? most + more : null;
}

/**
 * The stretch of horizon that holds both ends of the move. Seventy degrees fill a phone's width. A
 * longer swing is drawn smaller, and so is one to overhead: both ends stay in the window, clear of the steps.
 */
export function lookFor(c: Ends, box: Box): Look {
  const wide = wideOf(c);
  const base = lookAt((c.to.az - wide / 2 + 360) % 360, box);
  const ring = box.wide ? 36 : 24;
  let scale = Math.min(base.scale, (box.w * 57.3) / (Math.abs(wide) + 34));
  for (const { az, alt } of [c.from, c.to]) {
    const [x, y] = project(az, Math.max(0, alt), { ...base, scale: 1 });
    const across = (box.w / 2 - ring) / Math.abs(x - box.w / 2);
    const up = (box.h - (box.wide ? 82 : 72) - ring) / (box.h - y);
    scale = Math.min(scale, across, up);
  }
  return { ...base, scale };
}

export function moveSlots(n: Night): Slots {
  const view = moveView(n);
  const c = follow(n);
  const going = moving(n);
  const seconds = c != null && going ? left(n, c) : null;
  const at = tube(n);
  const here = at ?? { alt: 0, az: 180 };
  const way: Ends | null = c && { from: c.from, to: c.to, wide: c.far.turn };
  const lookIn = (box: Box) => lookFor(way ?? { from: here, to: here }, box);
  // On its way to rest, or swinging across the sky, it is going nowhere that has a name.
  const target = n.session?.goto?.target_id != null ? goingTo(n) : null;
  const beside = besideWhich(target);
  const whole = target != null ? wholeOf(n, knownAs(n, target)) : "";
  // On the way to one of a list it has the name that the list has it under.
  const said = planning(n) != null ? listName(whole) : plainly(whole);
  const name = beside != null ? `Beside ${beside}` : capital(said);
  return {
    scene: "sky",
    turn: going ? "scope" : "you",
    sheet: "low",
    loud: stirring(n),
    view: {
      ...view,
      line:
        join(view.line ?? (seconds != null && `About ${span(seconds)} left.`), inTheChat(n) && IN_CHAT) || undefined,
    },
    work: n.session?.goto?.state === "slewing" && n.session.goto.correction === 0 ? <Left {...toGo(n)} /> : undefined,
    picture: (box) => {
      const look = lookIn(box);
      return <SkyView box={box} look={look} clear={way != null ? kept(way, look, box, name, at) : []} />;
    },
    marks: (box) => {
      const look = lookIn(box);
      return (
        <>
          <Compass box={box} look={look} />
          <Route box={box} look={look} course={way} tube={at} left={toGo(n)?.turn} name={name} />
        </>
      );
    },
  };
}

/** What is left to turn and to tilt, big enough to read from beside the telescope. Each keeps its own place. */
export function Left({ turn, tilt }: { turn?: number; tilt?: number }) {
  if (turn == null || tilt == null) return null;
  return (
    <p className="togo">
      <span>
        <b>{degrees(turn)}</b> {turn >= 0 ? "right" : "left"}
      </span>
      <span>
        <b>{degrees(tilt)}</b> {tilt >= 0 ? "up" : "down"}
      </span>
    </p>
  );
}

const NAMES = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];

/** The horizon is the sheet's edge; this is its scale. */
export function Compass({ box, look }: { box: Box; look: Look }) {
  const ticks = [];
  const at = (az: number) => project(az, 0, look)[0];
  // On a low map they stand close together, and there isn't room for every name.
  const room = (step: number) => at(look.az + step / 2) - at(look.az - step / 2);
  const every = room(45) > 60 ? 45 : room(90) > 44 ? 90 : 180;
  for (let az = Math.ceil((look.az - 175) / 5) * 5; az <= look.az + 175; az += 5) {
    const x = at(az);
    if (x < 2 || x > box.w - 2) continue;
    const named = az % every === 0;
    ticks.push(
      <g key={az}>
        <line className="tick" x1={tidy(x)} x2={tidy(x)} y1={box.h} y2={box.h + (named ? 9 : 5)} />
        {named && x > 36 && x < box.w - 36 && (
          <text className="tx strong" x={tidy(x)} y={labelY(box) + 5} textAnchor="middle">
            {NAMES[(((az / 45) % 8) + 8) % 8]}
          </text>
        )}
      </g>,
    );
  }
  return <>{ticks}</>;
}

/** The place on the map this much of the way along. */
const along = (c: Ends, part: number, look: Look) =>
  project(c.from.az + wideOf(c) * part, c.from.alt + (c.to.alt - c.from.alt) * part, look);

/**
 * The ring round the place it is going to, and where its name goes: beside it, or over or under
 * it, whichever comes first that is in the window and off the way there.
 */
export function goal(c: Ends, look: Look, box: Box, name: string) {
  const big = box.wide ? 1.5 : 1;
  const [x, y] = project(c.to.az, c.to.alt, look);
  // As wide as it comes out in red light, where the type is larger and heavier.
  const long = (7 + name.length * 10.5) * big;
  const middle = Math.min(box.w - long / 2 - 2, Math.max(long / 2 + 2, x));
  const level = Math.min(box.h - 6 * big, y + 7 * big);
  const lower = Math.min(box.h - 6 * big, y + 22 * big);
  const places = [
    { x: x + 20 * big, y: level, anchor: "start", left: x + 20 * big },
    { x: x - 20 * big, y: level, anchor: "end", left: x - 20 * big - long },
    { x: middle, y: y - 22 * big, anchor: "middle", left: middle - long / 2 },
    { x: middle, y: y + 34 * big, anchor: "middle", left: middle - long / 2 },
    { x: x + 16 * big, y: lower, anchor: "start", left: x + 16 * big },
    { x: x - 16 * big, y: lower, anchor: "end", left: x - 16 * big - long },
  ] as const;
  const words = (p: (typeof places)[number]): Area => ({
    left: p.left,
    right: p.left + long,
    top: p.y - 14 * big,
    bottom: p.y + 5 * big,
  });
  const within = ({ left, right, top, bottom }: Area) =>
    left > 0 && right < box.w && top > (box.wide ? 82 : 72) && bottom < box.h;
  const way = Array.from({ length: 61 }, (_, i) => along(c, i / 60, look)).filter(
    ([px, py]) => Math.hypot(px - x, py - y) > 14 * big,
  );
  const off = 3 * big;
  const clear = (a: Area) =>
    !way.some(([px, py]) => px > a.left - off && px < a.right + off && py > a.top - off && py < a.bottom + off);
  const inside = places.filter((p) => within(words(p)));
  const at = inside.find((p) => clear(words(p))) ?? inside[0] ?? places[0];
  return { x, y, at, words: words(at) };
}

/** Where no star's name is written: over the target's own, along the way there with its ring, and where the tube is now. */
export function kept(c: Ends, look: Look, box: Box, name: string, at: { alt: number; az: number } | null): Area[] {
  const r = box.wide ? 18 : 12;
  const round = (x: number, y: number, by: number): Area => ({
    left: x - by,
    right: x + by,
    top: y - by,
    bottom: y + by,
  });
  const areas = name !== "" ? [goal(c, look, box, name).words] : [];
  for (let i = 0; i <= 24; i += 1) {
    const [x, y] = along(c, i / 24, look);
    areas.push(round(x, y, i === 24 ? r * 1.4 : r));
  }
  if (at == null) return areas;
  // The motors do not keep to the straight way. In steps, so that the names do not move with every reading.
  const [x, y] = project(at.az, Math.max(0, at.alt), look).map((v) => Math.round(v / r) * r) as [number, number];
  return [...areas, round(x, y, r * 1.5)];
}

export function Route({
  box,
  look,
  course,
  tube,
  left,
  name,
}: {
  box: Box;
  look: Look;
  course: Ends | null;
  tube: { alt: number; az: number } | null;
  /** How far it still turns, where that isn't the shorter way. */
  left?: number;
  name: string;
}) {
  if (tube == null) return null;
  const at = project(tube.az, Math.max(0, tube.alt), look);
  const big = box.wide ? 1.5 : 1;
  if (course == null) return <circle className="now" cx={tidy(at[0])} cy={tidy(at[1])} r={8 * big} />;
  const { from, to } = course;
  const path = (way: Ends) => {
    let d = "";
    for (let i = 0; i <= 40; i += 1) {
      const [x, y] = along(way, i / 40, look);
      d += `${i === 0 ? "M" : "L"}${tidy(x)} ${tidy(y)}`;
    }
    return d;
  };
  const end = goal(course, look, box, name);
  return (
    <>
      <path className="corner" d={path({ from, to: tube, wide: left != null ? wideOf(course) - left : undefined })} />
      <path className="route" d={path({ from: tube, to, wide: left })} strokeDasharray={`0 ${8 * big}`} />
      <circle className="ground" cx={tidy(end.x)} cy={tidy(end.y)} r={14 * big} />
      <circle className="corner" cx={tidy(end.x)} cy={tidy(end.y)} r={14 * big} />
      {name !== "" && (
        <text className="tx goal" x={tidy(end.at.x)} y={tidy(end.at.y)} textAnchor={end.at.anchor}>
          {name}
        </text>
      )}
      <g className="tube" style={{ transform: `translate(${tidy(at[0])}px, ${tidy(at[1])}px)` }}>
        <circle className="now" r={8.5 * big} />
      </g>
    </>
  );
}
