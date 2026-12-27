// A mosaic on the star chart: its panels round the target, upright and in the shape of the console's cell, over stars
// turned as the camera will see them. Large, each says what it gets, and a tap
// changes that. Small, in the corner of a photograph, it says how far the mosaic has got.
import type { Lying } from "../laid";
import type { Box } from "../look/edge";
import { tidy } from "../look/edge";
import { numbers, type Grid, type Panel } from "../mosaic";
import { plainly } from "../position";
import type { Sight } from "../sky/sights";
import { placed, StarsAt, widthOf } from "./Chart";

/** A square a finger finds, in pixels. What is larger than the mosaic is only shown as far as that allows. */
const FINGER = 56;

/**
 * Where a mosaic falls in the window, and how large the sky behind it is drawn. It makes way for what stands in the
 * lower right corner, whose own upper left corner is `beside`: to its left or above it, wherever it is larger.
 */
export function gridOn(
  box: Box,
  floor: number,
  { columns, rows }: Grid,
  [across, down]: Lying["cell"],
  sight: Sight,
  beside?: [x: number, y: number],
) {
  // Both sides of a panel are a finger wide, as far as the window has room.
  const put = (w: number, floor: number) =>
    placed(
      { ...box, w },
      floor,
      [columns * across, rows * down],
      widthOf(sight),
      () => FINGER / Math.min(across, down),
    );
  const at = put(box.w, floor);
  if (beside == null || at.x + at.w <= beside[0] || at.y + at.h <= beside[1]) return at;
  const [left, above] = [put(beside[0], floor), put(box.w, box.h - beside[1])];
  return left.scale > above.scale ? left : above;
}

/** What one of them is, for whoever cannot see where it is: "Panel 1, 20 min". */
export interface Square {
  words: string;
  /** How it is drawn. */
  as?: string;
  /** It says more than there is room for. */
  short?: string;
  /** What a tap on this one does, where not all of them take one, and what it is called then. */
  open?: (() => void) | undefined;
  name?: string | undefined;
}

/** Which way north is, where the frame's up is another: the chart lies turned by the grid's angle. */
function North({ angle, at }: { angle: number; at: { x: number; y: number; w: number } }) {
  // Beside the grid where there is room, and else above its right end. A grid with no room beside it is wide, and ends
  // far to the right of the words above the picture.
  const beside = at.x >= 32;
  const [left, top] = [tidy(at.x + at.w + (beside ? 2 : -28)), tidy(at.y - (beside ? 0 : 30))];
  return (
    <svg
      role="img"
      aria-label="North"
      viewBox="-14 -14 28 28"
      width={28}
      height={28}
      style={{ position: "absolute", left, top, transform: `rotate(${angle}deg)`, pointerEvents: "none" }}
    >
      <path d="M0 12V-2M-4 2L0 -3L4 2" fill="none" stroke="#fff" strokeWidth="1.5" />
      <text y="-5" fill="#fff" fontSize="9" textAnchor="middle">
        N
      </text>
    </svg>
  );
}

/** The stars, and the panels over them. Without `onTap` they are only looked at, but for those that open something. */
export function Panels({
  grid,
  lies,
  sight,
  box,
  floor,
  beside,
  square,
  onTap,
}: {
  grid: Grid;
  lies: Lying;
  sight: Sight;
  box: Box;
  floor: number;
  beside?: [x: number, y: number] | undefined;
  square: (number: number) => Square;
  onTap?: (number: number) => void;
}) {
  const at = gridOn(box, floor, grid, lies.cell, sight, beside);
  const side = lies.cell[0] * at.scale;
  const squares = numbers(grid).map((i) => ({ i, ...square(i) }));
  // All of them in one manner: "20 min" beside "90" would be two units.
  const roomy = squares.every(({ words }) => side >= words.length * 8 + 4);
  return (
    <>
      <StarsAt
        sight={sight}
        box={box}
        at={[at.x + at.w / 2, at.y + at.h / 2]}
        scale={at.scale}
        label={`The stars around ${sight.name || plainly(sight.id)}`}
        angle={lies.angle}
      />
      {lies.angle !== 0 && <North angle={lies.angle} at={at} />}
      <div
        className="panels"
        role="group"
        aria-label="Panels"
        style={{
          left: tidy(at.x),
          top: tidy(at.y),
          width: tidy(at.w),
          height: tidy(at.h),
          gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`,
        }}
      >
        {squares.map(({ i, words, short = words, as, name = `Panel ${i}`, open = onTap && (() => onTap(i)) }) => {
          const text = roomy ? words : side >= 26 ? short : "";
          return open == null ? (
            <span key={i} data-as={as}>
              {text}
            </span>
          ) : (
            <button key={i} data-as={as} aria-label={`${name}, ${words}`} onClick={open}>
              {text}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The whole of it, small: what is done is solid, the one that is on has a ring round it, and the rest are outlines. */
export function Little({ columns, rows, panels }: { columns: number; rows: number; panels: Panel[] }) {
  return (
    <svg className="little" viewBox={`0 0 ${columns * 12} ${rows * 12}`} aria-hidden="true">
      {panels.map(({ number, state }) => {
        const [x, y] = [((number - 1) % columns) * 12, Math.floor((number - 1) / columns) * 12];
        if (state === "out") return null;
        if (state === "done") return <rect key={number} x={x + 1} y={y + 1} width={10} height={10} />;
        return (
          <g key={number} data-state={state}>
            <rect className="line" x={x + 1.75} y={y + 1.75} width={8.5} height={8.5} />
            {state === "now" && <rect x={x + 4} y={y + 4} width={4} height={4} />}
          </g>
        );
      })}
    </svg>
  );
}
