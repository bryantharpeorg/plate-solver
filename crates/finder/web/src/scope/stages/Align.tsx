// Lining up. Most nights nobody sees this: a camera shows where it points in its first photo,
// and an eyepiece keeps its line-up from night to night. When it is needed it is one tap.
import { useEffect, type MouseEvent } from "react";
import { dismiss, lineUp, refuse } from "../actions";
import { finderAid, type Night } from "../console";
import { alignView, camera, located } from "../guide";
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
/** How far a star can drift between one finder picture and the next, in its pixels. */
const DRIFT = 40;

function Tap({ n, box, star }: { n: Night; box: Box; star: Ui["tapped"] }) {
  const map = finderMap(n, box, {});
  const { stars } = n;
  useEffect(() => {
    const { tapped } = getUi();
    if (tapped == null || stars == null || tapped.frame === stars.frame) return;
    // The sky drifts while nothing follows it, so the mark goes with its star into each new picture.
    const now = nearest(stars.at, tapped.x, tapped.y, DRIFT);
    if (now != null) setUi({ tapped: { frame: stars.frame, x: now[0], y: now[1] } });
  }, [stars]);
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
    setUi({ tapped: { frame: stars.frame, x: star[0], y: star[1] } });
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
