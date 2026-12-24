// At the eyepiece. What the finder sees with the eyepiece ringed on it, arrows to bring the
// thing to the middle, and what is worth seeing next without a long walk across the sky.
import { useEffect } from "react";
import type { NudgeDirection } from "../../api";
import { goTo, nudge, putAwayArrows, useDoing } from "../actions";
import type { Night } from "../console";
import { held, lookView, ringed, short } from "../guide";
import type { Slots } from "../look/Frame";
import { tidy, type Box } from "../look/edge";
import { Icon } from "../look/icons";
import { finderMap, finderSize, FinderView, LiveSince } from "../parts/Finder";
import { isUp, type Choice } from "../plan";
import { separation } from "../sky/astro";
import { setUi, type Ui } from "../ui";
import { degrees } from "../words";
import { bestTonight } from "./Choose";

export function lookSlots(n: Night, ui: Ui): Slots {
  const view = lookView(n);
  const target = held(n);
  const aim = n.session?.aim;
  const { w, h } = finderSize(n);
  const keep = {
    point: aim != null ? ([aim.x / w, aim.y / h] as [number, number]) : undefined,
    at: [0.5, 0.5] as [number, number],
    zoom: 1.35,
  };
  return {
    scene: "finder",
    turn: "you",
    // Three small buttons do not fit side by side.
    sheet: view.more.length > 1 ? "more" : undefined,
    bare: true,
    view,
    picture: (box) => <FinderView box={box} keep={keep} />,
    caption: <LiveSince n={n} more={ringed(n) ? ". The ring is the eyepiece's view." : ""} />,
    marks: (box) => <Eyepiece n={n} box={box} keep={keep} name={target?.id === "here" ? "" : short(target)} />,
    work: (
      <div className="beside">
        <Near n={n} />
        <Pad big={ui.big} ready={n.session?.track?.state === "tracking"} />
      </div>
    ),
    aside: (
      <button className="quiet" onClick={() => setUi({ big: !ui.big })}>
        {ui.big ? "Smaller steps" : "Bigger steps"}
      </button>
    ),
  };
}

/** Arcseconds to one of the finder camera's pixels, by the last picture it matched. */
let scale: number | null = null;

/** Where the eyepiece looks, and the target's outline where the console says it is. */
function Eyepiece({ n, box, keep, name }: { n: Night; box: Box; keep: Parameters<typeof finderMap>[2]; name: string }) {
  const map = finderMap(n, box, keep);
  const { w, h } = finderSize(n);
  const aim = n.session?.aim ?? { x: w / 2, y: h / 2 };
  const [x, y] = map.to(aim.x, aim.y);
  const place = n.session?.guidance?.placement;
  scale = n.live?.report.pointing?.arcsec_per_px ?? scale;
  // Half a degree across, a Moon's width, which is about what an eyepiece takes in.
  const r = Math.min(box.w * 0.3, Math.max(28, scale != null ? (900 / scale) * map.scale : box.h * 0.27));
  const on = place?.on_frame ? map.to(place.x, place.y) : null;
  const long = place?.on_frame ? Math.max(7, (place.axes[0] * map.scale) / 2) : 0;
  const thin = place?.on_frame ? Math.max(7, (place.axes[1] * map.scale) / 2) : 0;
  // How far the outline reaches above its middle, turned as it is.
  const turned = (((place?.on_frame ? place.angle : 0) - 90) * Math.PI) / 180;
  const tall = Math.hypot(long * Math.sin(turned), thin * Math.cos(turned));
  // Its name stands over the two of them when they are together, else over the target alone.
  const together = on != null && Math.hypot(on[0] - x, on[1] - y) < r + long;
  const above = on == null ? 0 : (together ? Math.min(y - r, on[1] - tall) : on[1] - tall) - 11;
  const below = on == null ? 0 : (together ? Math.max(y + r, on[1] + tall) : on[1] + tall) + 23;
  // Under them where the steps and the caption leave no room. With none there either, the title still says it.
  const words = above >= (box.wide ? 40 : 84) ? above : below <= box.h - 10 ? below : null;
  return (
    <>
      <circle className="ring" cx={tidy(x)} cy={tidy(y)} r={tidy(r)} />
      <path
        className="ring"
        d={`M${tidy(x - 9)} ${tidy(y)}h-9M${tidy(x + 9)} ${tidy(y)}h9M${tidy(x)} ${tidy(y - 9)}v-9M${tidy(x)} ${tidy(y + 9)}v9`}
      />
      {on != null && place?.on_frame && (
        <>
          <ellipse
            className="fine"
            rx={tidy(long)}
            ry={tidy(thin)}
            transform={`translate(${tidy(on[0])} ${tidy(on[1])}) rotate(${tidy(place.angle - 90)})`}
          />
          {words != null && (
            <text
              className="tx big sky"
              textAnchor="middle"
              x={tidy(Math.min(box.w - 48, Math.max(48, together ? x : on[0])))}
              y={tidy(words)}
            >
              {name}
            </text>
          )}
        </>
      )}
    </>
  );
}

const WAYS: { way: NudgeDirection; turn: number }[] = [
  { way: "up", turn: -90 },
  { way: "left", turn: 180 },
  { way: "right", turn: 0 },
  { way: "down", turn: 90 },
];

/** The console moves it only while it is following something: that is what brings it back in step. */
export function Pad({ big, ready }: { big: boolean; ready: boolean }) {
  const { nudge: waiting } = useDoing();
  useEffect(() => putAwayArrows, []);
  return (
    <div className="pad" role="group" aria-label="Move the telescope a little">
      {WAYS.map(({ way, turn }) => (
        <button
          key={way}
          data-way={way}
          aria-label={`Move ${way}`}
          disabled={!ready}
          data-on={waiting.includes(way) || undefined}
          onClick={() => void nudge(way, big ? "coarse" : "fine")}
        >
          <Icon name="next" turn={turn} />
        </button>
      ))}
    </div>
  );
}

/** Good things a short move away, best first. */
export function closeBy(n: Night, list: Choice[]): (Choice & { away: number })[] {
  const target = held(n);
  if (target == null) return [];
  return (
    list
      .filter((t) => isUp(t, n.now) && t.look >= 1 && t.id !== short(target))
      .map((t) => ({ ...t, away: separation(target.ra_deg, target.dec_deg, t.ra, t.dec) }))
      // What is nearer than that is in the same view already.
      .filter((t) => t.away > 0.4 && t.away < 25)
      .sort((a, b) => a.away / (0.5 + a.look) - b.away / (0.5 + b.look))
      .slice(0, 3)
      .sort((a, b) => a.away - b.away)
  );
}

function Near({ n }: { n: Night }) {
  const { busy } = useDoing();
  const near = closeBy(n, bestTonight(n));
  if (near.length === 0) return <div />;
  return (
    <div className="near">
      <h2>Close by</h2>
      {near.map((t) => (
        <button key={t.id} disabled={busy != null} onClick={() => void goTo(t.id)}>
          <span>{t.name && t.name.length < 15 ? t.name : t.id}</span> <i>{degrees(t.away)}</i>
        </button>
      ))}
    </div>
  );
}
