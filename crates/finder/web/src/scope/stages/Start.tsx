// The first screen of a night: the parts coming up, what is in the focuser, and how the
// night itself will go, with the Moon's path as the edge.
import { act, chooseKind, useDoing } from "../actions";
import type { Night } from "../console";
import { gear, homeless } from "../gear";
import { camera, drawn, startView } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, through, tidy, type Box } from "../look/edge";
import { begin } from "../place";
import { FinderView, LiveSince } from "../parts/Finder";
import { Home, saveHere } from "../parts/Home";
import { across, Hours, NowDot, perDegree } from "../parts/scale";
import { altAz, moon, nightOf, type Night as Dark } from "../sky/astro";
import { PAST, stretch } from "../parts/hill";
import { canAsk, savePlace, Site } from "../parts/Site";
import { lookAt, SkyView } from "../parts/Sky";
import { Door } from "../sheets/Part";
import type { Ui } from "../ui";
import { clock } from "../words";
import { LIST, onward, waiting } from "./Choose";

export function startSlots(n: Night, ui: Ui): Slots {
  const site = n.session?.site ?? null;
  const asksKind = n.online && n.setup?.needs_kind === true;
  const asksHome = n.online && !asksKind && n.setup != null && homeless(n);
  const asksSite = n.online && !asksKind && !asksHome && n.setup != null && n.session != null && site == null;
  const dark = site != null ? nightOf({ lat: site.lat_deg, lon: site.lon_deg }, n.now) : null;
  const seen = startView(n, n.online);
  // By day there is nothing to focus on, and a list that waits for the evening can be looked through.
  const early = dark != null && n.now < dark.set && seen.main?.deed === "focus.start" && waiting(n);
  const view = early ? { ...seen, main: LIST, more: [] } : onward(n, seen);
  if (asksHome) view.main = { deed: "go.start", label: "Connect" };
  if (asksSite)
    view.main = {
      deed: "go.start",
      label: canAsk() && ui.site.lat + ui.site.lon === "" ? "Use my location" : "Save this place",
    };
  const span = dark != null ? stretch(dark, n.now) : null;
  const path = span != null && site != null ? moonPath({ lat: site.lat_deg, lon: site.lon_deg }, span) : null;
  const seeing = n.online && n.session?.node?.connected === true;
  return {
    scene: seeing ? "finder" : "sky",
    turn: "you",
    sheet: asksKind
      ? "low"
      : n.online && (view.tone === "warn" || view.more.length > 0 || gear(n).length > 5)
        ? "tall"
        : undefined,
    bare: path == null,
    view,
    onMain: asksHome
      ? saveHere
      : asksSite
        ? savePlace
        : view.main
          ? () => {
              // To look through a list is no beginning of the night.
              if (view.main!.deed !== "go.night") begin(n.now);
              void act(view.main!.deed);
            }
          : undefined,
    picture: (box) => (seeing ? <FinderView box={box} /> : <SkyView box={box} look={lookAt(180, box)} />),
    caption: seeing ? <LiveSince n={n} /> : <span>{drawn(n) ?? "Tonight's sky, looking south"}</span>,
    edge: path != null ? (x, box) => through(path, box, PAST)(x) * perDegree(box) : flat,
    marks:
      dark != null && path != null && span != null
        ? (box) => <NightMarks box={box} dark={dark} span={span} path={path} now={n.now} />
        : undefined,
    work: asksKind ? (
      <Kinds />
    ) : asksHome ? (
      <Home home={ui.home} onSave={saveHere} />
    ) : asksSite ? (
      <Site site={ui.site} onSave={savePlace} />
    ) : n.online && n.setup != null && n.session != null ? (
      <Parts n={n} />
    ) : null,
  };
}

/** The Moon's height every quarter hour through what is left of the night, none of it below the ground. */
function moonPath(site: { lat: number; lon: number }, [from, to]: [number, number]): number[] {
  const path: number[] = [];
  for (let i = -PAST; i <= 60 + PAST; i += 1) {
    const t = from + ((to - from) * i) / 60;
    const { ra, dec } = moon(t);
    path.push(Math.max(0, altAz(ra, dec, site, t).alt));
  }
  return path;
}

function NightMarks({
  box,
  dark,
  span,
  path,
  now,
}: {
  box: Box;
  dark: Dark;
  span: [number, number];
  path: number[];
  now: number;
}) {
  const [from, to] = span;
  const x = across(from, to, box);
  const lift = (px: number) => through(path, box, PAST)(px) * perDegree(box);
  const seen = path.slice(PAST, -PAST);
  const top = Math.max(...seen);
  const lit = Math.round(moon(now).lit * 100);
  const words = lit > 97 ? "Full Moon" : `Moon, ${lit}% lit`;
  const t = Math.min(to, Math.max(from, now));
  const half = box.wide ? 62 : 52;
  const peak = Math.min(
    box.w - box.m - half,
    Math.max(box.m + half, box.m + (seen.indexOf(top) / 60) * (box.w - 2 * box.m)),
  );
  // Keep the Moon's name clear of the dot that marks now, and of what is written at the top.
  const name = box.h - lift(peak) - 12;
  const clear = name > 75 && (Math.abs(peak - x(t)) > half + 12 || lift(peak) - lift(x(t)) > 26);
  return (
    <>
      <Hours from={from} to={to} box={box} />
      <line className="span" x1={tidy(Math.max(box.m, x(dark.dark)))} x2={tidy(x(dark.light))} y1={box.h} y2={box.h} />
      {top > 8 && lit >= 3 && clear && (
        <text className="tx big sky" x={tidy(peak)} y={tidy(name)} textAnchor="middle">
          {words}
        </text>
      )}
      {top > 24 ? (
        <text className="tx" x={tidy(peak)} y={box.h - 12} textAnchor="middle">
          {`Dark ${clock(dark.dark)} to ${clock(dark.light)}`}
        </text>
      ) : (
        <text
          className="tx sky"
          x={box.w - box.m}
          y={tidy(box.h - Math.max(...path) * perDegree(box) - 12)}
          textAnchor="end"
        >
          {`Dark ${clock(dark.dark)} to ${clock(dark.light)}`}
        </text>
      )}
      <NowDot x={x(t)} up={lift(x(t))} box={box} />
    </>
  );
}

function Parts({ n }: { n: Night }) {
  const { busy } = useDoing();
  const kind = camera(n) ? "imaging" : "visual";
  return (
    <>
      <ul className="gear">
        {gear(n).map((part) => (
          <li key={part.key}>
            <Door of={part} beside={part.act != null} />
            {part.act != null && (
              <button className="quiet" disabled={busy != null} onClick={() => void act(part.act!.deed)}>
                {part.act.label}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="choice foot" role="group" aria-label="What is in the focuser">
        {(["imaging", "visual"] as const).map((k) => (
          <button
            key={k}
            aria-pressed={k === kind}
            disabled={busy != null}
            onClick={() => k !== kind && void chooseKind(k)}
          >
            {k === "imaging" ? "Camera" : "Eyepiece"}
          </button>
        ))}
      </div>
    </>
  );
}

function Kinds() {
  return (
    <div className="answers">
      <button onClick={() => void chooseKind("imaging")}>
        <span>
          A camera<small>Focus it, then photograph</small>
        </span>
      </button>
      <button onClick={() => void chooseKind("visual")}>
        <span>
          An eyepiece<small>Go to a target and look</small>
        </span>
      </button>
    </div>
  );
}
