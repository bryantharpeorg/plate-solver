// Lining up. Most nights nobody sees this: a camera shows where it points in its first photo,
// and an eyepiece keeps its line-up from night to night. When it is needed it is one tap.
import { useEffect, type MouseEvent } from "react";
import { dismiss, lineUp, MOVED_ON, refuse } from "../actions";
import { finderAid, getNight, type Night } from "../console";
import { alignView, camera, located, moving } from "../guide";
import type { Slots } from "../look/Frame";
import { tidy, type Box } from "../look/edge";
import { finderMap, FinderView, LiveSince } from "../parts/Finder";
import { visit } from "../place";
import { getUi, setUi, type Ui } from "../ui";
import { focusSlots } from "./Focus";

export function alignSlots(n: Night, ui: Ui): Slots {
  if (finderAid(n)) return focusSlots(n);
  const eyepiece = !camera(n) && located(n);
  const star = eyepiece ? ui.tapped : null;
  const view = alignView(n);
  return {
    scene: "finder",
    turn: "you",
    sheet: "low",
    bare: true,
    view:
      star == null
        ? view
        : {
            title: "This star?",
            line: "It should be the one in the middle of the eyepiece. If not, tap another.",
            tone: "plain",
            main: { deed: "go.choose", label: "Line up on this star" },
            more: [],
          },
    onMain:
      star != null
        ? () =>
            void lineUp(star.frame, star.x, star.y).then((done) => {
              if (!done) return;
              setUi({ tapped: null });
              visit(null);
            })
        : undefined,
    picture: (box) => <FinderView box={box} />,
    caption: <LiveSince n={n} />,
    marks: eyepiece ? (box) => <Tap n={n} box={box} star={star} /> : undefined,
  };
}

/** The star nearest to where a finger landed, in the finder's own pixels; none when the finger missed. */
export function nearest(stars: [number, number][], x: number, y: number, reach: number): [number, number] | null {
  let best: [number, number] | null = null;
  let least = reach;
  for (const [sx, sy] of stars) {
    const d = Math.hypot(sx - x, sy - y);
    if (d < least) [best, least] = [[sx, sy], d];
  }
  return best;
}

const FINGER = 34;
/**
 * While nothing is followed the stars drift through the finder's picture, and through the eyepiece just the same. So a
 * star that was in the middle there counts only for as long as it is about where it was tapped: within so many of the
 * finder camera's pixels, which is as far as the console looks for it. A cloud or a hand on the tube can hide it for so
 * many seconds.
 */
const [ABOUT, HIDDEN_S] = [10, 3];

function Tap({ n, box, star }: { n: Night; box: Box; star: Ui["tapped"] }) {
  const map = finderMap(n, box, {});
  const { stars } = n;
  useEffect(() => {
    const { tapped } = getUi();
    if (tapped == null || stars == null || tapped.frame === stars.frame) return;
    const night = getNight();
    const at = nearest(stars.at, ...tapped.from, ABOUT);
    if (at != null) return setUi({ tapped: { ...tapped, frame: stars.frame, x: at[0], y: at[1], seen: night.now } });
    if (night.now - tapped.seen < HIDDEN_S && !moving(night)) return;
    setUi({ tapped: null });
    if (!moving(night)) refuse(MOVED_ON);
  }, [stars]);
  // Whoever comes back has looked at something else since.
  useEffect(() => () => setUi({ tapped: null }), []);
  const tap = (event: MouseEvent<SVGRectElement>) => {
    if (stars == null) return;
    const at = event.currentTarget.getBoundingClientRect();
    const [x, y] = map.from(event.clientX - at.left, event.clientY - at.top);
    const star = nearest(stars.at, x, y, FINGER / map.scale);
    if (star == null) {
      setUi({ tapped: null });
      return refuse("No star there. Tap right on one");
    }
    dismiss();
    setUi({ tapped: { frame: stars.frame, x: star[0], y: star[1], from: star, seen: getNight().now } });
  };
  const [x, y] = star != null ? map.to(star.x, star.y) : [0, 0];
  return (
    <>
      <rect className="touch" x="0" y="0" width={box.w} height={box.h} fill="transparent" onClick={tap} />
      {star != null && (
        <g transform={`translate(${tidy(x)} ${tidy(y)})`}>
          <circle className="corner" r="19" />
          <path className="corner" d="M0-19v-12M0 19v12M-19 0h-12M19 0h12" />
        </g>
      )}
    </>
  );
}
