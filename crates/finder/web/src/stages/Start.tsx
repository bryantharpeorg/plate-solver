// The first screen of a night: the parts coming up, what is in the focuser, and how the
// night itself will go, with the Moon's path as the edge.
import { act, chooseKind, useDoing } from "../actions";
import type { Night } from "../console";
import { dewAtStart } from "../dew";
import { gear, homeless, placedAs } from "../gear";
import { collimationRow } from "../collimate";
import { camera, drawn, startView } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, through, tidy, type Box } from "../look/edge";
import { begin, visit } from "../place";
import { FinderView, LiveSince } from "../parts/Finder";
import { Home, saveHere } from "../parts/Home";
import { across, Hours, NowDot, perDegree } from "../parts/scale";
import { altAz, moon, nightOf, type Night as Dark } from "../sky/astro";
import { PAST, stretch } from "../parts/hill";
import { canAsk, savePlace, Site, toPlace } from "../parts/Site";
import { lookAt, SkyView } from "../parts/Sky";
import { Door } from "../sheets/Part";
import { open, type Ui } from "../ui";
import { clock } from "../words";
import { LIST, onward, waiting } from "./Choose";

export function startSlots(n: Night, ui: Ui): Slots {
  const site = n.session?.site ?? null;
  const asksKind = n.online && n.setup?.needs_kind === true;
  const asksHome = n.online && !asksKind && n.setup != null && homeless(n);
  const asksSite = n.online && !asksKind && !asksHome && n.setup != null && n.session != null && site == null;
  const lists = n.online && !asksKind && !asksHome && !asksSite && n.setup != null && n.session != null;
  const rows = lists ? partsOf(n).length + (placedAs(n) != null ? 1 : 0) + (collimationRow(n) != null ? 1 : 0) : 0;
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
      : n.online && (view.tone === "warn" || view.more.length > 0 || rows > 5)
        ? "tall"
        : rows === 5
          ? "more"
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
    ) : lists ? (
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

/**
 * Where the Moon's name and the hours of the dark stand, each whole and neither over the other. The name goes over the
 * Moon's path where that is `highest`, and the hours inside the path, or in the sky beside the name where it doesn't hold
 * them. `lift`: how high the path is there. Without a name `highest` is null.
 */
export function labels(box: Box, lift: (x: number) => number, highest: number | null) {
  // Half of how wide each is at the most, which is in red light, with a little room.
  const [name, hours] = box.wide ? [62, 90] : [54, 87];
  const [first, last] = [box.m, box.w - box.m];
  const within = (at: number, half: number) => Math.min(last - half, Math.max(first + half, at));
  const along = (at: number, half: number) => Array.from({ length: 9 }, (_, i) => lift(at + (i / 4 - 1) * half));
  const over = (at: number, half: number) => box.h - Math.max(...along(at, half)) - 12;
  const peak = within(highest ?? 0, name);
  const inside = within(highest ?? 0, hours);
  const named = { half: name, x: peak, y: over(peak, name) };
  if (highest != null && Math.min(...along(inside, hours - 5)) > 24)
    return { moon: named, dark: { from: "middle" as const, x: inside, y: box.h - 12 } };
  const free = (at: number) => highest == null || Math.abs(at - peak) >= name + hours;
  const right = free(last - hours);
  const beside = right ? last - hours : first + hours;
  const y = over(beside, hours);
  // With no room on either side of it the name moves over, away from the dot that marks now. Where even that is too
  // narrow it goes above the hours.
  const x = beside + hours + name;
  const moved = x <= last - name ? { ...named, x, y: over(x, name) } : { ...named, y: Math.min(named.y, y - 20) };
  return {
    moon: free(beside) ? named : moved,
    dark: { from: right ? ("end" as const) : ("start" as const), x: right ? last : first, y },
  };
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
  const named = top > 8 && lit >= 3;
  const highest = box.m + (seen.indexOf(top) / 60) * (box.w - 2 * box.m);
  const at = labels(box, lift, named ? highest : null);
  // Keep the Moon's name clear of the dot that marks now, and of what is written at the top.
  const { half, x: peak, y: name } = at.moon;
  const clear = name > 75 && (Math.abs(peak - x(t)) > half + 12 || lift(peak) - lift(x(t)) > 26);
  return (
    <>
      <Hours from={from} to={to} box={box} />
      <line className="span" x1={tidy(Math.max(box.m, x(dark.dark)))} x2={tidy(x(dark.light))} y1={box.h} y2={box.h} />
      {named && clear && (
        <text className="tx big sky" x={tidy(peak)} y={tidy(name)} textAnchor="middle">
          {words}
        </text>
      )}
      <text
        className={at.dark.from === "middle" ? "tx" : "tx sky"}
        x={tidy(at.dark.x)}
        y={tidy(at.dark.y)}
        textAnchor={at.dark.from}
      >
        {`Dark ${clock(dark.dark)} to ${clock(dark.light)}`}
      </text>
      <NowDot x={x(t)} up={lift(x(t))} box={box} />
    </>
  );
}

/** The parts it lists. The heaters are among them only while there is something to know of them. */
function partsOf(n: Night) {
  const dew = dewAtStart(n);
  return dew != null ? [...gear(n), dew] : gear(n);
}

function Parts({ n }: { n: Night }) {
  const { busy } = useDoing();
  const kind = camera(n) ? "imaging" : "visual";
  const [site, placed] = [n.session?.site, placedAs(n)];
  const collimation = collimationRow(n);
  return (
    <>
      <ul className="gear">
        {partsOf(n).map((part) => (
          <li key={part.key}>
            <Door of={part} beside={part.act != null} onTap={() => open(part.part)} />
            {part.act != null && (
              <button className="quiet" disabled={busy != null} onClick={() => void act(part.act!.deed)}>
                {part.act.label}
              </button>
            )}
          </li>
        ))}
        {site != null && placed != null && (
          <li>
            <Door of={{ name: "Place", state: "up", words: placed }} onTap={() => toPlace(site)} />
          </li>
        )}
        {collimation != null && (
          <li>
            <Door of={collimation} onTap={() => visit("collimate")} />
          </li>
        )}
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
