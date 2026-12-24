// Turning the finder's own screws until it looks where the camera does. Above this stands what it sees, live, with its
// middle marked and the camera's picture as it lies in there.
import { doneLining, lineUpFinder, useDoing } from "../actions";
import { useNight, type Night } from "../console";
import { cameraIn, lineWords, type Inside } from "../finderline";
import { tidy, type Box } from "../look/edge";
import type { Slots } from "../look/Frame";
import { finderMap, finderSize, FinderView, LiveSince } from "../parts/Finder";
import { Halt, Said } from "./Veil";

export function FinderLine() {
  const n = useNight();
  // `note`: what it waits for before it can begin again.
  const { busy, note } = useDoing();
  const { title, line = null, over } = lineWords(n);
  const words = note ?? line;
  return (
    <>
      <h2>{title}</h2>
      <Said>{words != null && <p>{words}</p>}</Said>
      <div className="buttons">
        {over && (
          <button disabled={busy != null} onClick={() => void lineUpFinder()}>
            Go on lining up
          </button>
        )}
        <Halt />
        <button disabled={busy != null} onClick={() => void doneLining()}>
          Done
        </button>
      </div>
    </>
  );
}

/** So much of the picture lies behind this, where it does not stand beside it. */
const COVERED = 64;
const keep = (box: Box) => ({ floor: box.beside ? 0 : COVERED });

/** The page's window while this is up. */
export function screwSlots(n: Night): Partial<Slots> {
  const it = cameraIn(n);
  return {
    scene: "finder",
    sheet: "under",
    bare: true,
    mute: true,
    edge: undefined,
    work: undefined,
    aside: undefined,
    picture: (box) => <FinderView box={box} keep={keep(box)} />,
    caption: (box) => (
      <LiveSince n={n} more={it != null && shows(n, box, it) ? LEGEND[it.corners ? "frame" : "circle"] : ""} />
    ),
    marks: (box) => <Marks n={n} box={box} it={it} />,
  };
}
const LEGEND = { frame: ". The frame is the camera's view.", circle: ". The circle is where the camera looks." };

function Marks({ n, box, it }: { n: Night; box: Box; it: Inside | null }) {
  const map = finderMap(n, box, keep(box));
  const { w, h } = finderSize(n);
  const [x, y] = map.to(w / 2, h / 2);
  return (
    <>
      {it != null && (
        <g opacity={it.old ? 0.5 : undefined}>
          <Camera it={it} map={map} />
          {!shows(n, box, it) && <Way box={box} from={[x, y]} to={map.to(...it.at)} />}
        </g>
      )}
      <g transform={`translate(${tidy(x)} ${tidy(y)})`}>
        <circle className="ring" r="11" />
        <path className="ring" d="M0-11v-10M0 11v10M-11 0h-10M11 0h10" />
      </g>
    </>
  );
}

type Map = ReturnType<typeof finderMap>;

/** Its middle can be seen, or a corner of it. Of one side alone nobody can tell which way it goes on. */
function shows(n: Night, box: Box, { at, corners }: Inside) {
  const map = finderMap(n, box, keep(box));
  return [at, ...(corners ?? [])].some((place) => {
    const [x, y] = map.to(...place);
    return x > SEEN && x < box.w - SEEN && y > TOP(box) && y < box.h - keep(box).floor - SEEN;
  });
}
/** So far from the rim it catches the eye. */
const SEEN = 12;
/** Above this stand the steps and the caption. */
const TOP = (box: Box) => (box.wide ? 82 : 74);

/** The camera's picture, or at least where it looks. */
function Camera({ it: { at, corners, reach }, map }: { it: Inside; map: Map }) {
  if (corners == null) {
    const [x, y] = map.to(...at);
    return <circle className="corner" cx={tidy(x)} cy={tidy(y)} r={tidy(Math.max(19, (reach ?? 0) * map.scale))} />;
  }
  const on = corners.map((c) => map.to(...c));
  const line = on.map(([x, y]) => `${tidy(x)} ${tidy(y)}`);
  // Each corner reaches a little way along the two sides that meet in it.
  const part = (i: number, to: number) => {
    const [[x, y], [tx, ty]] = [on[i]!, on[(to + 4) % 4]!];
    const share = Math.min(0.2, 13 / Math.hypot(tx - x, ty - y));
    return `${tidy(x + (tx - x) * share)} ${tidy(y + (ty - y) * share)}`;
  };
  return (
    <>
      <path className="fine" d={`M${line.join("L")}Z`} opacity="0.55" />
      <path className="corner" d={line.map((c, i) => `M${part(i, i - 1)}L${c}L${part(i, i + 1)}`).join("")} />
    </>
  );
}

const RIM = 18;

/** At the edge of the window, the way to what lies beyond it. */
function Way({ box, from: [x, y], to: [tx, ty] }: { box: Box; from: [number, number]; to: [number, number] }) {
  const [dx, dy] = [tx - x, ty - y];
  const across = dx > 0 ? box.w - RIM - x : x - RIM;
  const along = dy > 0 ? box.h - keep(box).floor - RIM - y : y - TOP(box) - RIM;
  const share = Math.min(across / Math.abs(dx || 1e-9), along / Math.abs(dy || 1e-9));
  const long = Math.hypot(dx, dy);
  const [ax, ay] = [x + dx * share, y + dy * share];
  return (
    <>
      <path
        className="now"
        d="M12 0L-9-10L-4 0L-9 10Z"
        transform={`translate(${tidy(ax)} ${tidy(ay)}) rotate(${tidy((Math.atan2(dy, dx) * 180) / Math.PI)})`}
      />
      <text className="tx goal" textAnchor="middle" x={tidy(ax - (dx / long) * 48)} y={tidy(ay - (dy / long) * 26 + 6)}>
        camera
      </text>
    </>
  );
}
