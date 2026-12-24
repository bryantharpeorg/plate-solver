// What is drawn over the finder camera's picture for somebody at the eyepiece: where that looks, the target's
// outline, and the names of what else is there.
import { useEffect, useRef } from "react";
import type { Night } from "../console";
import { letGoOf } from "../eyepiece";
import { camera, holding, knownAs, pushOnly, ringed } from "../guide";
import {
  inside,
  LANDMARKS,
  lying,
  matchedIn,
  named,
  overIt,
  pixelOf,
  reach,
  round,
  shortOf,
  widthOf,
  type Lying,
  type Matched,
  type Named,
  type Outline,
} from "../inview";
import { tidy, type Box } from "../look/edge";
import type { Area } from "../sky/map";
import { MOON, theMoon } from "../sky/moon";
import { planets } from "../sky/planets";
import { SIGHTS, type Sight } from "../sky/sights";
import { setUi } from "../ui";
import { finderMap, finderSize, LiveSince } from "./Finder";
import { siteOf } from "./hill";

type Keep = Parameters<typeof finderMap>[2];

/** In a window as low as this the ring only has room under the caption when nothing is drawn larger than it has to be. */
const LOW = 200;

/** How the picture lies in the window: with the place that the eyepiece looks at in the middle. `zoom`: how near. */
export function centred(n: Night, box: Box, zoom = 1.35): Keep {
  const { aim } = n.session ?? {};
  const { w, h } = finderSize(n);
  return { ...(aim != null && { point: [aim.x / w, aim.y / h] }), zoom: box.h < LOW ? 1 : zoom };
}

/** What is on show, and what the ring is as soon as that is known. On a camera night nobody looks into an eyepiece. */
export const EyeCaption = ({ n }: { n: Night }) => (
  <LiveSince n={n} more={ringed(n) && !camera(n) ? ". The ring is the eyepiece's view." : ""} />
);

/** Arcseconds to one of the finder camera's pixels, by the last picture it matched. */
let scale: number | null = null;

/** How long the last match is good for where nothing follows the sky, which then drifts out of it. In seconds. */
const DRIFTED_S = 30;

/** What the picture on show is of, as far as that is known. */
function seen(n: Night): Matched | null {
  const { shown, live, session } = n;
  if (shown == null) return null;
  // A picture that did not match shows the same sky as the one before, unless somebody has a hand on the tube.
  const itself = shown.preview_seq === live?.preview_seq;
  const pushed = pushOnly(n) || session?.track?.push?.state === "moving";
  return itself || (!pushed && (holding(n) || n.now - shown.time < DRIFTED_S)) ? matchedIn(shown) : null;
}

/** Less than this and it would be a dot. */
const LEAST = 7;

type Map = ReturnType<typeof finderMap>;

/** What has no known angle is drawn round, over the same area, as on its chart. */
function outlined(map: Map, { x, y, axes, angle }: Lying, pa: number | null | undefined): Outline {
  const [at, round] = [map.to(x, y), Math.sqrt(axes[0] * axes[1])];
  const [long, thin] = (pa == null ? [round, round] : axes).map((v) => Math.max(LEAST, v * map.scale)) as [
    number,
    number,
  ];
  return { x: at[0], y: at[1], long, thin, lies: angle + map.turn - 90 };
}

/** What it is on, or was until it let go, as far as it is in the picture. */
function targetIn(n: Night, map: Map, m: Matched | null): Outline | null {
  const { track, target: chosen, guidance } = n.session ?? {};
  const target = track?.wanted ? track.target : (letGoOf(n) ?? chosen);
  if (target == null || target.id === "here") return null;
  const site = siteOf(n.session?.site);
  // It is where it has got to by now, which is no longer the place that the telescope was sent to.
  const moon = site != null && knownAs(n, target) === MOON ? theMoon(site, n.now) : null;
  if (moon != null) {
    const place = m != null ? lying(m, moon) : null;
    return place != null ? outlined(map, place, null) : null;
  }
  const [long, pa] = [target.major_arcmin ?? 0, target.pa_deg ?? null];
  // Before this phone has seen a picture that matched there is the console's own word, which is about what was chosen.
  const theirs = target.id === chosen?.id && guidance?.placement?.on_frame ? guidance.placement : null;
  const place =
    m != null
      ? lying(m, { ra: target.ra_deg, dec: target.dec_deg, size: [long, target.minor_arcmin ?? long], pa })
      : theirs;
  return place != null ? outlined(map, place, pa) : null;
}

/** What is worth a look, wherever it is just now. */
const worth = (n: Night) => [...SIGHTS, ...planets(n.now)];

/** What was tapped, as far as anything was. */
function tappedIn(n: Night, map: Map, m: Matched | null, tapped: string | null): Outline | null {
  const about = m != null && tapped != null ? worth(n).find((t) => t.id === tapped) : null;
  const lies = about != null ? lying(m!, about) : null;
  return lies != null ? outlined(map, lies, about!.pa) : null;
}

/** As large as a name is written, and as what only helps to find one's way. */
const sizes = (box: Box) => (box.wide ? [16.2, 14.5] : [15.1, 13.5]) as [number, number];

/**
 * Where the eyepiece looks, the target, what was tapped, and the target's name, in the window. `m`: which sky is in
 * the picture.
 */
function laid(n: Night, box: Box, keep: Keep, name: string, m: Matched | null, tapped: string | null = null) {
  const map = finderMap(n, box, keep);
  const { w, h } = finderSize(n);
  const [x, y] = map.to(n.session?.aim?.x ?? w / 2, n.session?.aim?.y ?? h / 2);
  scale = (n.shown ?? n.live)?.report.pointing?.arcsec_per_px ?? scale;
  // Half a degree across, a Moon's width, which is about what an eyepiece takes in.
  const r = Math.min(box.w * 0.3, Math.max(28, scale != null ? (900 / scale) * map.scale : box.h * 0.27));
  const ring = { x, y, r };
  const on = targetIn(n, map, m);
  const asked = tappedIn(n, map, m, tapped);
  // Nothing is written over the steps and the caption.
  const room: Area = { left: 6, right: box.w - 6, top: box.wide ? 82 : 72, bottom: box.h - 8 };
  const there = on != null && inside({ left: 0, right: box.w, top: 0, bottom: box.h }, on);
  // What was tapped keeps its mark, and its line.
  const lines = asked != null ? [asked, round({ ...asked, r: 12 })] : [];
  const words = there && name !== "" ? overIt(name, on, ring, lines, room) : null;
  return { map, ring, on, asked, room, there, words };
}

const drawn = ({ long, thin, x, y, lies }: Outline) => ({
  rx: tidy(long),
  ry: tidy(thin),
  transform: `translate(${tidy(x)} ${tidy(y)}) rotate(${tidy(lies)})`,
});

type Marked = { n: Night; name: string } & Pick<ReturnType<typeof laid>, "ring" | "words">;

/** Where the telescope looks, how much of that an eyepiece takes in, and what the target is called. */
function Marks({ n, name, ring: { x, y, r }, words }: Marked) {
  return (
    <>
      {!camera(n) && <circle className="ring" cx={tidy(x)} cy={tidy(y)} r={tidy(r)} />}
      <path
        className="ring"
        d={`M${tidy(x - 9)} ${tidy(y)}h-9M${tidy(x + 9)} ${tidy(y)}h9M${tidy(x)} ${tidy(y - 9)}v-9M${tidy(x)} ${tidy(y + 9)}v9`}
      />
      {words != null && (
        <text
          className="tx big sky"
          textAnchor="middle"
          x={tidy((words.left + words.right) / 2)}
          y={tidy(words.top + 15)}
        >
          {name}
        </text>
      )}
    </>
  );
}

/** What is drawn over the finder camera's picture. `tapped`: which of the names on it, if any. */
interface Over {
  n: Night;
  box: Box;
  keep: Keep;
  name: string;
  tapped: string | null;
}

export const Eyepiece = ({ n, box, keep, name, tapped }: Over) => (
  <Marks n={n} name={name} {...laid(n, box, keep, name, seen(n), tapped)} />
);

/** How wide a name comes out is only guessed at. Left of its mark it ends there, so that it never runs into it. */
const ends = (side: Named["side"]) => side.includes("left");

/** So many other things get their names, and so many of the brightest stars. More, and nobody finds the one they are after. */
const [THINGS, STARS] = [3, 2];

/**
 * The target's outline, and what else is in the picture and worth a look, by its name. A tap on one says what it is.
 * The brightest stars are only there to find one's way by: the console knows none of them, and can't be sent to one.
 */
export function Names({ n, box, keep, name, tapped }: Over) {
  const was = useRef<{ things: Named[]; stars: Named[] }>({ things: [], stars: [] });
  const m = seen(n);
  const { map, ring, on, asked, room, words } = laid(n, box, keep, name, m, tapped);
  const [big, small] = sizes(box);
  const own = words != null ? [words] : [];
  const spots = (list: readonly (Pick<Sight, "id" | "ra" | "dec"> & { look?: number })[]) =>
    m == null
      ? []
      : list.flatMap((t) => {
          const px = pixelOf(m, t.ra, t.dec);
          if (px == null) return [];
          const [x, y] = map.to(...px);
          return [{ id: t.id, look: t.look ?? 0, x, y }];
        });
  const sights = worth(n).filter((t) => t.look > 0 && t.id !== name);
  // Any higher, and a name would be in the dark that lies behind the steps and the caption.
  const under = { ...room, top: room.top + 10 };
  const around = {
    room: under,
    ring,
    outlines: [on, asked].filter((line) => line != null),
    target: on != null ? ([on.x, on.y] as [number, number]) : null,
  };
  const things = named(spots(sights), was.current.things, THINGS, { ...around, size: big, taken: own });
  const stars = named(spots(LANDMARKS), was.current.stars, STARS, {
    ...around,
    size: small,
    taken: [...own, ...things.map(reach)],
    clear: true,
  });
  const there = asked != null && inside(under, asked) ? tapped : null;
  const last = useRef(there);
  useEffect(() => void (was.current = { things, stars }));
  // What was tapped has left the view, and with it whatever was asked about it. What is close by was never in it.
  useEffect(() => {
    if (tapped != null && there == null && last.current === tapped) setUi({ named: null });
    last.current = there;
  }, [tapped, there]);
  useEffect(() => () => setUi({ named: null }), []);
  return (
    <>
      <svg className="spots" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
        {on != null && <ellipse className="fine" {...drawn(on)} />}
        {asked != null && <ellipse className="ring" {...drawn(asked)} />}
        {things.map(
          ({ id, x, y }) => id !== tapped && <circle key={id} className="ring" cx={tidy(x)} cy={tidy(y)} r={4} />,
        )}
        {stars.map(({ id, words, side }) => (
          <text
            key={id}
            className="tx sky"
            textAnchor={ends(side) ? "end" : "start"}
            x={tidy(ends(side) ? words.right : words.left)}
            y={tidy(words.bottom - 4)}
          >
            {id}
          </text>
        ))}
      </svg>
      {things.map((it) => {
        const { left, top, right, bottom } = reach(it);
        const called = sights.find((t) => t.id === it.id)?.name;
        return (
          <button
            key={it.id}
            className="named"
            style={{ left: tidy(left), top: tidy(top), width: tidy(right - left), height: tidy(bottom - top) }}
            aria-label={called ? `${it.id}, ${called}` : it.id}
            aria-pressed={it.id === tapped}
            onClick={() => setUi({ named: it.id === tapped ? null : it.id })}
          >
            <span
              style={{
                top: tidy(it.words.top - top),
                ...(ends(it.side) ? { right: tidy(right - it.words.right) } : { left: tidy(it.words.left - left) }),
              }}
            >
              {it.id}
            </span>
          </button>
        );
      })}
    </>
  );
}

/** So many of the stars that the finder camera sees now are enough to see them go by. */
const DOTS = 70;

/**
 * Close to the target, while the telescope is pushed by hand: the stars as the finder camera has them this moment,
 * round the eyepiece's ring, and the target there or the way to it. Over a picture that is as new as the marks are,
 * the stars are left to that. `m`: which sky they are in, as long as anybody knows.
 */
export function Closing({
  n,
  box,
  keep,
  name,
  m,
  pictured,
}: {
  n: Night;
  box: Box;
  keep: Keep;
  name: string;
  m: Matched | null;
  pictured: boolean;
}) {
  const { map, ring, room, ...marks } = laid(n, box, keep, name, m);
  const { on, there, words } = m != null ? marks : { on: null, there: false, words: null };
  const dots = pictured ? [] : (n.live?.report.detected ?? []).slice(0, DOTS);
  return (
    <svg className="spots" viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
      {dots.map(([px, py], i) => {
        const [x, y] = map.to(px, py);
        return <circle key={i} className="star" cx={tidy(x)} cy={tidy(y)} r={tidy(2.8 - (1.9 * i) / DOTS)} />;
      })}
      {on != null && <ellipse className="fine" {...drawn(on)} />}
      <Marks n={n} name={name} ring={ring} words={words} />
      {on != null && !there && <Rim to={on} from={ring} room={room} name={name} />}
    </svg>
  );
}

/** At the edge of the picture, the way to what lies beyond it. */
function Rim({
  from,
  to,
  room,
  name,
}: {
  from: { x: number; y: number; r: number };
  to: Outline;
  room: Area;
  name: string;
}) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const [w, h] = [
    dx > 0 ? room.right - 14 - from.x : from.x - room.left - 14,
    dy > 0 ? room.bottom - 14 - from.y : from.y - room.top - 14,
  ];
  const part = Math.min(Math.abs(w / (dx || 1e-9)), Math.abs(h / (dy || 1e-9)));
  const [x, y] = [from.x + dx * part, from.y + dy * part];
  const long = Math.hypot(dx, dy);
  const [wx, wy] = shortOf([x, y], [dx / long, dy / long], widthOf(name, 18.5), [to, round(from)]);
  return (
    <>
      <path
        className="now"
        d="M12 0L-9 -10L-4 0L-9 10Z"
        transform={`translate(${tidy(x)} ${tidy(y)}) rotate(${tidy((Math.atan2(dy, dx) * 180) / Math.PI)})`}
      />
      <text className="tx goal" textAnchor="middle" x={tidy(wx)} y={tidy(wy + 6)}>
        {name}
      </text>
    </>
  );
}
