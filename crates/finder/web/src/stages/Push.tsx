// Pushing by hand. The same map as on a move, with somebody's hands for motors: the dot goes where they push. Close to
// the target it shows what the finder camera sees around the eyepiece, and the picture itself once the tube stands still.
import { useEffect, useRef } from "react";
import { getNight, hearLive, watchLive, type Night } from "../console";
import { called, knownAs, tube } from "../guide";
import { matchedIn, type Matched } from "../inview";
import type { Slots } from "../look/Frame";
import type { Box } from "../look/edge";
import { siteOf } from "../parts/hill";
import { centred, Closing, EyeCaption } from "../parts/Eyepiece";
import { FinderView } from "../parts/Finder";
import { SkyView } from "../parts/Sky";
import { buzz, hear, rest as sleep, toggleSound, useSound } from "../parts/sound";
import { close, pace, pushView, reached, resting, settled, wayTo, type Reach, type Rest } from "../push";
import { altAz } from "../sky/astro";
import { capital } from "../words";
import { sightOf } from "./Choose";
import { Compass, Left, lookFor, kept, Route, type Ends } from "./Move";

/** What has to be known from one report to the next of a way that somebody is on. */
interface Going {
  /** Where to, and when that was asked for: another time it is another way. */
  key: string;
  reach: Reach | null;
  near: boolean;
  /** Where the tube was when it was farthest from there: the map holds that and the target. */
  from: { alt: number; az: number; off: number } | null;
  /** Where the finder camera's middle was in the last picture of its that matched. */
  seen: Matched | null;
  rest: Rest | null;
}
let going: Going | null = null;

/** The map is drawn anew this often, in seconds, or it would be drawn with every report. */
const REDRAWN_S = 20;

/** Takes in what has been seen since. Drawing the same twice takes in nothing twice. */
function follow(n: Night) {
  const { session: s, live, toward } = n;
  const target = s!.target!;
  const site = siteOf(s!.site)!;
  const key = `${toward?.id} ${toward?.at}`;
  const was = going?.key === key ? going : { key, reach: null, near: false, from: null, seen: null, rest: null };
  const way = wayTo(n);
  const to = altAz(target.ra_deg, target.dec_deg, site, Math.round(n.now / REDRAWN_S) * REDRAWN_S);
  const { turn_deg: turn, tilt_deg: tilt } = way.guidance ?? {};
  // Where the console's own directions lead away from, which are as new as they come.
  const at = turn != null && tilt != null ? { alt: to.alt - tilt, az: (to.az - turn + 360) % 360 } : tube(n);
  const { off } = way;
  const matched = matchedIn(live);
  const p = live?.report.pointing;
  going = {
    key,
    reach: off != null ? reached(was.reach, off) : was.reach,
    near: off != null ? close(was.near, off) : was.near,
    from: at != null && off != null && off > (was.from?.off ?? -1) + 1 ? { ...at, off } : was.from,
    seen: matched ?? was.seen,
    rest: p != null ? resting(was.rest, altAz(p.ra_deg, p.dec_deg, site, live!.time), live!.time) : was.rest,
  };
  return { ...going, way, at, to };
}

export function pushSlots(n: Night): Slots {
  const { way, reach, near, at, from, to, seen, rest } = follow(n);
  const target = n.session!.target!;
  const name = capital(called(n, target));
  const view = pushView(n, way, reach, sightOf(knownAs(n, target), n.now)?.note);
  const { turn_deg: turn, tilt_deg: tilt } = way.guidance ?? {};
  const work = (
    <>
      <Ear off={view.tone === "warn" ? null : way.off} on={reach === "on"} live={n.live} />
      {reach === "far" && way.off != null && turn != null && tilt != null && <Left turn={turn} tilt={tilt} />}
    </>
  );
  const base = { turn: "you", sheet: "low", view, work, aside: view.tone === "warn" ? undefined : <Sound /> } as const;
  if (near) {
    const still = settled(rest, n);
    return {
      ...base,
      scene: "finder",
      bare: true,
      caption: <EyeCaption n={n} />,
      picture: (box) => (
        <>
          <div className="under" data-on={still || undefined}>
            <FinderView box={box} keep={centred(n, box, 1)} />
          </div>
          <Closing
            n={n}
            box={box}
            keep={centred(n, box, 1)}
            name={name}
            m={way.off != null ? seen : null}
            pictured={still}
          />
        </>
      ),
    };
  }
  const course: Ends = { from: from ?? at ?? to, to };
  const look = (box: Box) => lookFor(course, box);
  return {
    ...base,
    scene: "sky",
    picture: (box) => <SkyView box={box} look={look(box)} clear={kept(course, look(box), box, name, at)} />,
    marks: (box) => (
      <>
        <Compass box={box} look={look(box)} />
        <Route box={box} look={look(box)} course={course} tube={at} name={name} />
      </>
    ),
  };
}

function Sound() {
  const on = useSound();
  if (typeof AudioContext === "undefined") return null;
  return (
    <button className="quiet" aria-label="Sound" aria-pressed={on} onClick={toggleSound}>
      {on ? "Sound on" : "Sound"}
    </button>
  );
}

/** What was last seen of the way there is worth a beep for so long, in milliseconds. */
const OLD_MS = 3000;

/**
 * For whoever has their eyes on the tube and not on the phone: a beep that comes faster the nearer it is, and one of
 * its own, felt in the hand too, when it is there. `off` is null while nobody knows how far it is.
 */
function Ear({ off, on, live }: { off: number | null; on: boolean; live: Night["live"] }) {
  const sound = useSound();
  const now = useRef({ off, on });
  now.current = { off, on };
  const heard = useRef(0);
  useEffect(() => void (heard.current = performance.now()), [live]);
  // With each of the finder camera's reports, several a second, comes how far it is and which way.
  useEffect(watchLive, []);
  useEffect(() => {
    sleep(false);
    return () => sleep(true);
  }, []);
  useEffect(() => {
    if (!sound) return;
    let timer = 0;
    const next = () => {
      const { off, on } = now.current;
      // There, it has been said once, and somebody is looking. Told nothing new, it knows no more than they do.
      if (off != null && !on && performance.now() - heard.current < OLD_MS) hear(11, false);
      timer = window.setTimeout(next, 1000 * pace(off ?? 30));
    };
    timer = window.setTimeout(next, 300);
    return () => clearTimeout(timer);
  }, [sound]);
  useEffect(() => (sound ? hearLive() : undefined), [sound]);
  useEffect(() => {
    if (!on || !getNight().online) return;
    hear(6, true);
    buzz([60, 60, 160]);
  }, [on]);
  return null;
}
