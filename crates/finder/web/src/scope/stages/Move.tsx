// On the way. The real sky with the tube's path across it, how far is left, and Stop.
import type { Night } from "../console";
import { moveView, moving, short, stirring, toGo, tube } from "../guide";
import type { Slots } from "../look/Frame";
import { tidy, type Box } from "../look/edge";
import { lookAt, SkyView } from "../parts/Sky";
import { labelY } from "../parts/scale";
import { project, type Area, type Look } from "../sky/map";
import { degrees, span } from "../words";

interface Course {
  from: { alt: number; az: number };
  to: { alt: number; az: number };
  /** When and how far out it was first seen, to say how long is left. */
  since: number;
  far: { turn: number; tilt: number };
  /** It has come to a stand since. */
  stood?: boolean;
}

let course: Course | null = null;
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** The move under way, from where it was first seen to where it is going. */
function follow(n: Night): Course | null {
  const to = n.session?.goto?.destination;
  const at = tube(n);
  if (to == null || at == null) return moving(n) ? course : null;
  if (course != null && !moving(n)) course.stood = true;
  const same =
    course != null &&
    !(course.stood && moving(n)) &&
    Math.abs(turn(course.to.az, to.az_deg)) < 1.5 &&
    Math.abs(course.to.alt - to.alt_deg) < 1.5;
  if (!same) course = { from: at, to: { alt: to.alt_deg, az: to.az_deg }, since: n.now, far: toGo(n)! };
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
  return most + 3;
}

/** The stretch of horizon that holds both ends of the move. */
function lookFor(c: Course, box: Box): Look {
  const wide = turn(c.from.az, c.to.az);
  const base = lookAt((c.to.az - wide / 2 + 360) % 360, box);
  // Seventy degrees fill a phone's width; a longer swing is drawn smaller.
  const span = Math.abs(wide) + 34;
  return { ...base, scale: Math.min(base.scale, (box.w * 57.3) / span) };
}

export function moveSlots(n: Night): Slots {
  const view = moveView(n);
  const c = follow(n);
  const going = moving(n);
  const seconds = c != null && going ? left(n, c) : null;
  const facing = c != null ? c.to.az : (tube(n)?.az ?? 180);
  // On its way to rest, or swinging across the sky, it is going nowhere that has a name.
  const name = n.session?.goto?.target_id != null ? short(n.session.target) : "";
  return {
    scene: "sky",
    turn: going ? "scope" : "you",
    sheet: "low",
    loud: stirring(n),
    view: seconds != null && view.line == null ? { ...view, line: `About ${span(seconds)} left.` } : view,
    work: n.session?.goto?.state === "slewing" && n.session.goto.correction === 0 ? <Left {...toGo(n)} /> : undefined,
    picture: (box) => {
      const look = c != null ? lookFor(c, box) : lookAt(facing, box);
      return <SkyView box={box} look={look} clear={c != null && name !== "" ? [goal(c, look, box, name).words] : []} />;
    },
    marks: (box) => {
      const look = c != null ? lookFor(c, box) : lookAt(facing, box);
      return (
        <>
          <Compass box={box} look={look} />
          <Route box={box} look={look} course={c} tube={tube(n)} name={name} />
        </>
      );
    },
  };
}

/** What is left to turn and to tilt, big enough to read from beside the telescope. Each keeps its own place. */
function Left({ turn, tilt }: { turn?: number; tilt?: number }) {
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
  for (let az = Math.ceil((look.az - 80) / 5) * 5; az <= look.az + 80; az += 5) {
    const [x] = project(az, 0, look);
    if (x < 2 || x > box.w - 2) continue;
    const named = az % 45 === 0;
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

/** The ring round the place it is going to, and where its name goes: clear of the way there, if that fits. */
function goal(c: Course, look: Look, box: Box, name: string) {
  const big = box.wide ? 1.5 : 1;
  const [x, y] = project(c.to.az, c.to.alt, look);
  const [start] = project(c.from.az, Math.max(0, c.from.alt), look);
  const need = (26 + name.length * 10) * big;
  const leftward = start > x ? x > need : x > box.w - need;
  const edge = x + (leftward ? -20 : 20) * big;
  const words: Area = {
    left: leftward ? edge - need + 20 * big : x - 16 * big,
    right: leftward ? x + 16 * big : edge + need - 20 * big,
    top: y - 16 * big,
    bottom: y + 16 * big,
  };
  return { x, y, edge, leftward, words };
}

function Route({
  box,
  look,
  course,
  tube,
  name,
}: {
  box: Box;
  look: Look;
  course: Course | null;
  tube: { alt: number; az: number } | null;
  name: string;
}) {
  if (tube == null) return null;
  const at = project(tube.az, Math.max(0, tube.alt), look);
  const big = box.wide ? 1.5 : 1;
  if (course == null) return <circle className="now" cx={tidy(at[0])} cy={tidy(at[1])} r={8 * big} />;
  const { from, to } = course;
  const path = (a: { alt: number; az: number }, b: { alt: number; az: number }) => {
    let d = "";
    const swing = turn(a.az, b.az);
    for (let i = 0; i <= 40; i += 1) {
      const [x, y] = project(a.az + (swing * i) / 40, a.alt + ((b.alt - a.alt) * i) / 40, look);
      d += `${i === 0 ? "M" : "L"}${tidy(x)} ${tidy(y)}`;
    }
    return d;
  };
  const end = goal(course, look, box, name);
  return (
    <>
      <path className="corner" d={path(from, tube)} />
      <path className="route" d={path(tube, to)} strokeDasharray={`0 ${8 * big}`} />
      <circle className="ground" cx={tidy(end.x)} cy={tidy(end.y)} r={14 * big} />
      <circle className="corner" cx={tidy(end.x)} cy={tidy(end.y)} r={14 * big} />
      {name !== "" && (
        <text
          className="tx goal"
          x={tidy(end.edge)}
          y={tidy(end.y + 7 * big)}
          textAnchor={end.leftward ? "end" : "start"}
        >
          {name}
        </text>
      )}
      <g className="tube" style={{ transform: `translate(${tidy(at[0])}px, ${tidy(at[1])}px)` }}>
        <circle className="now" r={8.5 * big} />
      </g>
    </>
  );
}
