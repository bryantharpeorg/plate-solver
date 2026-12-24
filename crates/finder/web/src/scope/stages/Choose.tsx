// Tonight's best, first. The one at the top is already picked: its picture, how high it will
// climb, and one button. A tap on another row picks that one instead.
import { useEffect, useRef, type KeyboardEvent } from "react";
import { getTargets, type TargetMatch } from "../../api";
import { goTo, guarded, listed, photograph, refuse, relist, takeOff, useDoing } from "../actions";
import { getNight, type Night } from "../console";
import { asFramed, exactly, framed } from "../framing";
import { camera, held, justEnded, planning, planOver, running, wholeOf, type Act, type View } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, tidy, type Box, type Height } from "../look/edge";
import { Icon } from "../look/icons";
import { Framed, frameOn, Portrait, Thumb } from "../parts/Chart";
import { yours } from "../parts/Closer";
import { HillMarks, hillOf, siteOf } from "../parts/hill";
import { asked, comes, EachPhoto, lasting, Lengths } from "../parts/Lengths";
import { panels } from "../mosaic";
import { lay, type Place, visit } from "../place";
import { chooseView, handle, isUp, lookUp, outOf, targetView, when, type Choice, type Listing } from "../plan";
import { addView, few, lastList, targetOf, type Wanted } from "../several";
import { altAz, nightOf } from "../sky/astro";
import { planets } from "../sky/planets";
import { SIGHTS, type Kind, type Sight } from "../sky/sights";
import { tonight } from "../sky/tonight";
import { getUi, setUi, type Filter, type Ui } from "../ui";
import { count } from "../words";
import { mosaicOf } from "./Mosaic";
import { nightSlots } from "./Night";

// ---------------------------------------------------------------- what is up

const FRAME = "finder.frame";
/**
 * The camera's frame in arcminutes: measured by its first solved photo, and remembered for while it is off. A camera
 * that is on and has none yet is another one, or looks through something else now.
 */
export function frameOf(n: Night): [number, number] | null {
  const { state, relation } = n.imaging ?? {};
  const field = relation?.field;
  const frame: [number, number] | null = field != null ? [field.width_arcsec / 60, field.height_arcsec / 60] : null;
  try {
    if (frame != null) localStorage.setItem(FRAME, JSON.stringify(frame));
    else if (state === "ready") localStorage.removeItem(FRAME);
    else return JSON.parse(localStorage.getItem(FRAME) ?? "null") as [number, number] | null;
  } catch {
    // Known for as long as the console says it.
  }
  return frame;
}

export const terms = (n: Night) => {
  const site = siteOf(n.session?.site);
  return site == null
    ? null
    : {
        site,
        now: n.now,
        night: nightOf(site, n.now),
        minAlt: n.session?.min_alt_deg ?? 15,
        kind: camera(n) ? ("camera" as const) : ("eyepiece" as const),
        frame: frameOf(n),
      };
};

let ranked: { key: string; list: Choice[] } = { key: "", list: [] };
/** Tonight's targets, best first; worked out again every five minutes. */
export function bestTonight(n: Night): Choice[] {
  const at = terms(n);
  if (at == null) return [];
  const key = `${at.kind} ${at.site.lat} ${at.site.lon} ${at.minAlt} ${at.frame?.[0]} ${Math.floor(n.now / 300)}`;
  if (key !== ranked.key) ranked = { key, list: tonight([...SIGHTS, ...planets(n.now)], at) };
  return ranked.list;
}

const KINDS: Record<string, Kind> = {
  nebula: "nebula",
  planetary_nebula: "planetary",
  supernova_remnant: "remnant",
  open_cluster: "cluster",
  globular_cluster: "globular",
  galaxy: "galaxy",
  star: "star",
  planet: "planet",
};

/** What the console has told this page about, that the page's own list does not have. */
const met = new Map<string, Sight>();

/** Something the console found by name, in the list's own terms. */
function asSight(t: TargetMatch): Sight {
  const name = exactly(t);
  const known = SIGHTS.find((s) => s.id === name || s.id === t.id) ?? met.get(name);
  if (known != null) return known;
  const sight: Sight = {
    id: name,
    name: t.common_names[0] ?? "",
    kind: KINDS[t.family] ?? "star",
    ra: t.ra_deg,
    dec: t.dec_deg,
    size: [t.major_arcmin ?? 1, t.minor_arcmin ?? t.major_arcmin ?? 1],
    pa: t.pa_deg,
    mag: t.mag,
    look: 1,
    shoot: 1,
    note: "",
  };
  met.set(sight.id, sight);
  return sight;
}

/** Anything by its name: from the page's own list, or from what the console has said before. */
export const sightOf = (id: string, now: number): Sight | null =>
  SIGHTS.find((s) => s.id === id) ?? met.get(id) ?? planets(now).find((p) => p.id === id) ?? null;

const askedFor = new Set<string>();
/** Ask the console where something is that somebody put on its list by a name this page does not know. */
export function meet(id: string) {
  if (askedFor.has(id)) return;
  askedFor.add(id);
  getTargets(id).then(
    (found) => {
      const it = found.map(asSight).find((s) => s.id === id);
      if (it != null) setUi({});
    },
    () => void askedFor.delete(id),
  );
}

/** Give anything a place in tonight, even when it never gets high enough. */
export function asChoice(sight: Sight, n: Night): Choice {
  const at = terms(n);
  const known = bestTonight(n).find((t) => t.id === sight.id);
  if (known != null) return known;
  const usable = at != null ? tonight([sight], at)[0] : undefined;
  if (usable != null) return usable;
  const here = at != null ? altAz(sight.ra, sight.dec, at.site, n.now) : { alt: 0, az: 0 };
  return {
    ...sight,
    ...here,
    rising: false,
    best: n.now,
    bestAlt: here.alt,
    from: null,
    until: null,
    moon: null,
    score: 0,
    out: true,
  };
}

function find(id: string | null, n: Night, ui: Ui): Choice | null {
  if (id == null) return null;
  const known = bestTonight(n).find((t) => t.id === id) ?? ui.found?.find((t) => t.id === id);
  if (known != null) return known;
  const sight = sightOf(id, n.now);
  return sight != null ? asChoice(sight, n) : null;
}

/** What the telescope is at, or has just finished with: whoever comes from there wants another one. */
function doneWith(n: Night): string | null {
  const run = running(n) ?? (justEnded(n) ? n.imaging?.run : null);
  const on = n.session?.track?.wanted ? held(n) : null;
  const at = run?.target.name ?? (on != null ? exactly(on) : null);
  return at != null ? wholeOf(n, at) : null;
}

const FILTERS: { name: Filter; kinds: Kind[] }[] = [
  { name: "All", kinds: [] },
  { name: "Nebulae", kinds: ["nebula", "planetary", "remnant"] },
  { name: "Galaxies", kinds: ["galaxy"] },
  { name: "Clusters", kinds: ["cluster", "globular", "star"] },
];
const passes = (filter: Filter, t: Choice) => {
  const kinds = FILTERS.find((f) => f.name === filter)?.kinds ?? [];
  return kinds.length === 0 || kinds.includes(t.kind);
};
/** Something is typed and nothing goes by that name. */
const nothing = (ui: Ui) => ui.query != null && ui.query.trim() !== "" && ui.found?.length === 0;

// ---------------------------------------------------------------- the list

export const LIST: Act = { deed: "go.night", label: "Tonight's list" };
/** A list has been made and not begun, or has something left: that is what this night is for. */
export const waiting = (n: Night) => camera(n) && free(n) && listed(n).length > 0 && terms(n)?.night != null;
/** While one waits, the way on to a target is the way to that. Of one that has just been ended there is no word there. */
export const onward = (n: Night, view: View): View =>
  view.main?.deed === "go.choose" && waiting(n) && planOver(n) == null ? { ...view, main: LIST } : view;
/** It has the wide button for as long as nobody has tapped another target. */
export const listFirst = (n: Night, { picked, query }: Ui) => picked == null && query == null && waiting(n);

/** `taken`: something going on elsewhere has the line above the list, where tonight's own would be. */
export function chooseSlots(n: Night, ui: Ui, place: Place, taken = false): Slots {
  const cam = camera(n);
  // Several can be picked for one night. A tap then puts one on the list or takes it off.
  const chosen = place.stage === "add" && cam ? listed(n).map(targetOf) : null;
  const list = bestTonight(n);
  const done = doneWith(n);
  const some = list.filter((t) => passes(ui.filter, t));
  const best = some.find((t) => isUp(t, n.now) && t.id !== done) ?? some[0] ?? null;
  const opened = find(place.target, n, ui);
  if (opened != null && cam) return targetSlots(n, ui, opened);
  if (chosen == null && listFirst(n, ui))
    return {
      ...nightSlots(n, ui),
      sheet: undefined,
      raised: ui.raised,
      view: {
        title: `Tonight: ${few(listed(n).map((w) => w.id))}`,
        quiet: true,
        tone: "plain",
        main: LIST,
        more: [],
      },
      onMain: () => {
        setUi({ raised: false });
        visit("night");
      },
      work: <List n={n} ui={ui} list={list} picked={null} chosen={null} taken={false} />,
      aside: undefined,
    };
  // What was just typed is what is wanted: its first match is already picked.
  const found = ui.query ? (ui.found ?? []) : [];
  const picked =
    found.length > 0 ? (found.find((t) => t.id === ui.picked) ?? found[0]!) : (find(ui.picked, n, ui) ?? best);
  const site = siteOf(n.session?.site);
  const hill = picked != null && site != null ? hillOf(picked, site, n.now) : null;
  const photo = picked != null ? yours(picked.id, n.now) : null;
  return {
    scene: `target ${picked?.id ?? "none"}`,
    turn: "you",
    raised: ui.raised,
    view:
      chosen != null
        ? addView(listed(n).map((w) => w.id))
        : nothing(ui)
          ? { title: "Nothing by that name", quiet: true, tone: "plain", more: [] }
          : chooseView(picked, n.now, cam),
    onMain: () => {
      if (chosen != null) {
        setUi({ raised: false, query: null, found: null, picked: null });
        return visit("night");
      }
      if (picked == null) return;
      setUi({ raised: false });
      if (cam) visit("choose", picked.id);
      else guarded(`Go to ${picked.id}`, () => void goTo(picked.id));
    },
    picture: (box) =>
      picked != null ? (
        <Portrait sight={picked} box={box} floor={hill != null ? hill.edge(box.w / 2, box) : 0} />
      ) : null,
    onPicture: photo?.open,
    caption: <span>{photo?.words ?? (picked != null ? "Star chart" : "")}</span>,
    edge: hill?.edge ?? flat,
    marks:
      picked != null && hill != null && site != null
        ? (box) => <HillMarks box={box} hill={hill} target={picked} site={site} now={n.now} />
        : undefined,
    work: <List n={n} ui={ui} list={list} picked={picked} chosen={chosen} taken={taken} />,
  };
}

/** Another night's list, with whatever of it is not on tonight's yet. A tap puts that on. */
function Again({ n }: { n: Night }) {
  const last = lastList(n.plan, n.now);
  const on = new Set(listed(n).map((w) => w.id));
  const more = last?.list.filter((w) => !on.has(w.id)) ?? [];
  if (last == null || more.length === 0) return null;
  return (
    <ul className="rows">
      <li>
        <button
          onClick={() => {
            relist([...listed(getNight()), ...more]);
            setUi({ raised: false, picked: null });
            visit("night");
          }}
        >
          {last.name}
          <span>{last.of}</span>
          <Icon name="next" />
        </button>
      </li>
    </ul>
  );
}

/** Put one on tonight's list, or take it off. `off`: what these taps have taken off, for a second one to put back. */
function toggle(t: Choice, chosen: string[], off: Map<string, Wanted[]>) {
  const list = listed(getNight());
  setUi({ picked: t.id });
  if (chosen.includes(t.id)) {
    off.set(
      t.id,
      list.filter((w) => targetOf(w) === t.id),
    );
    takeOff((w) => targetOf(w) === t.id);
  } else if (off.has(t.id)) relist([...list, ...off.get(t.id)!]);
  else if (t.out) refuse(`${t.id}: ${outOf(t).toLowerCase()}`);
  else relist([...list, { id: t.id }]);
}

function List({
  n,
  ui,
  list,
  picked,
  chosen,
  taken,
}: {
  n: Night;
  ui: Ui;
  list: Choice[];
  picked: Choice | null;
  chosen: string[] | null;
  taken: boolean;
}) {
  const shown = ui.query ? (ui.found ?? []) : list.filter((t) => passes(ui.filter, t));
  // What was searched for comes in the order it fits the words. Each row says when it is up.
  const now = ui.query != null ? shown : shown.filter((t) => isUp(t, n.now));
  const later = ui.query != null ? [] : shown.filter((t) => !isUp(t, n.now));
  const stop = picked != null && shown.includes(picked) ? picked : (now[0] ?? later[0]);
  // A list that is there already has its own way in, over this one, unless something else has that place.
  const made = listed(n).length > 0;
  const several =
    chosen == null && ui.query == null && camera(n) && free(n) && (!made || taken) ? (
      <button onClick={() => visit(made ? "night" : "add")}>{made ? "Tonight's list" : "Pick several"}</button>
    ) : null;
  const off = useRef(new Map<string, Wanted[]>());
  const row = (t: Choice) => (
    <Row
      key={t.id}
      t={t}
      n={n}
      here={t === picked}
      stop={t === stop}
      on={chosen?.includes(t.id)}
      onTap={() => (chosen != null ? toggle(t, chosen, off.current) : setUi({ picked: t.id, raised: false }))}
    />
  );
  const ref = useRef<HTMLDivElement>(null);
  const changed = useRef(0);
  // A row picked far down the list stays in sight when the sheet goes back down.
  useEffect(() => {
    if (ui.picked == null || ui.raised) return;
    changed.current = performance.now();
    ref.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [ui.picked, ui.raised]);
  const scroll = () => {
    const top = ref.current?.scrollTop ?? 0;
    // The sheet comes up to give the list room. It must not fall again because of the jolt that made.
    if (performance.now() - changed.current < 500) return;
    if (top > 8 !== getUi().raised) {
      changed.current = performance.now();
      setUi({ raised: top > 8 });
    }
  };
  return (
    <>
      <div className="tabs">
        {ui.query == null ? (
          <>
            {FILTERS.map((f) => (
              <button
                key={f.name}
                aria-pressed={f.name === ui.filter}
                // What is picked is one of those on show.
                onClick={() =>
                  setUi({ filter: f.name, ...(picked != null && !passes(f.name, picked) && { picked: null }) })
                }
              >
                {f.name}
              </button>
            ))}
            <button className="find" aria-label="Search" onClick={() => setUi({ query: "", raised: true })}>
              <Icon name="find" />
            </button>
          </>
        ) : (
          <Search query={ui.query} />
        )}
      </div>
      <div className="list" ref={ref} onScroll={scroll} onKeyDown={(e) => arrows(e, chosen == null)}>
        {ui.query === "" && <p>Planets work too, and places in the sky, like 05h33m −05d.</p>}
        {chosen != null && ui.query == null && <Again n={n} />}
        {ui.query != null && ui.query.trim() !== "" && ui.found == null && (
          <p className="soon">{ui.unanswered ? "No answer from the telescope. Trying again." : "Looking it up"}</p>
        )}
        {now.length > 0 && (later.length > 0 || several != null) && (
          <div className="head">
            <h2>Up now</h2>
            {several}
          </div>
        )}
        {now.map(row)}
        {later.length > 0 && (
          <div className="head">
            <h2>Later tonight</h2>
            {now.length === 0 && several}
          </div>
        )}
        {later.map(row)}
        {nothing(ui) && <p>Nothing by that name. Try a number like M13 or NGC 7331.</p>}
      </div>
    </>
  );
}

const shut = () => setUi({ query: null, found: null });

function Search({ query }: { query: string }) {
  // The phone's back button closes it. Come back to rather than opened, it is left the way it was come to.
  useEffect(() => (navigator.userActivation?.isActive === false ? undefined : lay(shut)), []);
  useEffect(() => {
    const q = query.trim();
    if (q === "") return setUi({ found: null, unanswered: false });
    // The page's own list answers at once; the console, which knows thousands more, adds to it.
    const own = lookUp(q, [...SIGHTS, ...planets(getNight().now)]);
    const show = (more: Sight[]) =>
      setUi({ found: [...own, ...more].slice(0, 30).map((t) => asChoice(t, getNight())), unanswered: false });
    if (own.length > 0) show([]);
    else setUi({ found: null, unanswered: false });
    const stop = new AbortController();
    let timer = 0;
    const askFor = (wait: number) => {
      timer = window.setTimeout(() => {
        getTargets(q, stop.signal).then(
          (found) => show(found.map(asSight).filter((t) => !own.some((o) => o.id === t.id))),
          () => {
            if (stop.signal.aborted) return;
            setUi({ unanswered: true });
            askFor(2000);
          },
        );
      }, wait);
    };
    askFor(220);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [query]);
  return (
    <label className="findbox">
      <Icon name="find" />
      <input
        type="search"
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder="Name or number"
        aria-label="Search for a target"
        value={query}
        onChange={(e) => setUi({ query: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Escape") shut();
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      <button aria-label="Close search" onClick={shut}>
        <Icon name="shut" />
      </button>
    </label>
  );
}

/** The arrow keys go from row to row. For the Tab key the whole list is one stop, or the button after it is a hundred away. */
function arrows(e: KeyboardEvent<HTMLElement>, picks: boolean) {
  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (by == null) return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>(".row")];
  const to = rows[rows.indexOf(document.activeElement as HTMLElement) + by];
  if (to == null) return;
  e.preventDefault();
  to.focus();
  if (picks) to.click();
}

function Row({
  t,
  n,
  here,
  stop,
  on,
  onTap,
}: {
  t: Choice;
  n: Night;
  here: boolean;
  stop: boolean;
  /** Whether it is on tonight's list, while that is being made. */
  on?: boolean;
  onTap: () => void;
}) {
  return (
    <button className="row" aria-current={here || undefined} aria-pressed={on} tabIndex={stop ? 0 : -1} onClick={onTap}>
      <Thumb sight={t} size={52} />
      <b>{t.name || t.id}</b>
      <i>{t.name && t.name !== t.id ? handle(t) : ""}</i>
      <span className="when">{when(t, n.now)}</span>
      {on != null && <span className="check">{on && <Icon name="on" />}</span>}
    </button>
  );
}

// ---------------------------------------------------------------- one target, on a camera night

/** Nothing can be added to a night plan that is already going. */
const free = (n: Night) => planning(n) == null && running(n)?.by !== "plan";

/** How far up the edge reaches anywhere under a picture that is nearly as wide as the window. */
export const highest = (edge: Height, box: Box) =>
  Math.max(...[0.1, 0.3, 0.5, 0.7, 0.9].map((s) => edge(box.w * s, box)));

function targetSlots(n: Night, ui: Ui, t: Choice): Slots {
  const site = siteOf(n.session?.site);
  const hill = site != null ? hillOf(t, site, n.now) : null;
  const { options, picked } = lasting(n, ui, t);
  const frame = frameOf(n);
  // Framed tonight, it is photographed like that, and so it is drawn. Else your own photo of it is there, if there is one.
  const as = asFramed(ui.framings, t.id, n.now) ?? t.id;
  const beside = framed(as);
  const photo = beside == null ? yours(t.id, n.now) : null;
  const floor = (box: Box) => (hill == null ? 0 : frame != null ? highest(hill.edge, box) : hill.edge(box.w / 2, box));
  const list = listed(n);
  const listing: Listing = !free(n) ? null : list.some((w) => w.id === t.id) ? "on" : list.length > 0 ? "add" : "first";
  const mosaic = free(n) && !t.out ? mosaicOf(n, ui, t) : null;
  return {
    scene: `frame ${t.id}`,
    turn: "you",
    sheet: options.length > 0 && mosaic != null ? "more" : undefined,
    view: targetView(t, picked, frame, listing),
    line: comes(n, ui, picked, t.id),
    onMain: () => {
      if (picked == null && listing != null && !t.out) {
        if (listing !== "on") relist([...list, { id: t.id }]);
        setUi({ picked: t.id });
        visit("night");
      } else if (picked == null) visit("choose");
      else guarded(`Photograph ${t.id}`, () => void photograph(as, asked(picked, ui)));
    },
    picture: (box) =>
      frame != null ? (
        <Framed sight={t} box={box} floor={floor(box)} frame={frame} beside={beside} />
      ) : (
        <Portrait sight={t} box={box} floor={floor(box)} />
      ),
    onPicture: photo?.open,
    caption: (
      <span>
        {photo?.words ??
          (frame == null
            ? "Star chart. The first photo will measure the camera's frame"
            : `Camera frame${beside != null ? ", as you framed it" : ""}`)}
      </span>
    ),
    edge: hill?.edge ?? flat,
    marks:
      hill != null && site != null
        ? (box) => (
            <>
              {frame != null && <Corners box={box} at={frameOn(box, floor(box), frame, t, photo == null)} />}
              <HillMarks
                box={box}
                hill={hill}
                target={t}
                site={site}
                now={n.now}
                plan={picked != null ? { from: n.now, to: picked.ends } : undefined}
              />
            </>
          )
        : undefined,
    work: (options.length > 0 || mosaic != null) && (
      <>
        <ul className="rows">
          {options.length > 0 && (
            <li>
              <EachPhoto n={n} />
            </li>
          )}
          {mosaic != null && (
            <li>
              <button onClick={() => visit("mosaic", t.id)}>
                Mosaic
                <span>
                  {list.some((w) => w.id === mosaic.id) ? "On tonight's list" : count(panels(mosaic.grid), "panel")}
                </span>
                <Icon name="next" />
              </button>
            </li>
          )}
        </ul>
        <Lengths of={options} picked={picked} />
      </>
    ),
    aside: isUp(t, n.now) ? (
      <>
        {picked != null && listing != null && <Several t={t} listing={listing} />}
        <GoFirst t={t} as={as} />
      </>
    ) : undefined,
  };
}

/** From one target to a night of several. */
function Several({ t, listing }: { t: Choice; listing: NonNullable<Listing> }) {
  return (
    <button
      className="quiet"
      onClick={() => {
        if (listing !== "on") relist([...listed(getNight()), { id: t.id }]);
        setUi({ picked: t.id, raised: false });
        visit(listing === "first" ? "add" : "night");
      }}
    >
      {{ first: "Add another", add: "Add to the list", on: "Tonight's list" }[listing]}
    </button>
  );
}

/** To see what the camera has of it, and to frame it, before there is a photograph. */
function GoFirst({ t, as }: { t: Choice; as: string }) {
  const { busy } = useDoing();
  return (
    <button className="quiet" disabled={busy != null} onClick={() => guarded(`Go to ${t.id}`, () => void goTo(as))}>
      Go there first
    </button>
  );
}

export function Corners({ box, at }: { box: Box; at: { x: number; y: number; w: number; h: number } }) {
  const q = Math.min(box.wide ? 22 : 13, at.h / 5);
  const [x, y, r, b] = [at.x, at.y, at.x + at.w, at.y + at.h].map(tidy) as [number, number, number, number];
  return (
    <>
      <rect className="fine" x={x} y={y} width={tidy(at.w)} height={tidy(at.h)} opacity="0.55" />
      <path
        className="corner"
        d={`M${x} ${y + q}V${y}H${x + q}M${r - q} ${y}H${r}V${y + q}M${r} ${b - q}V${b}H${r - q}M${x + q} ${b}H${x}V${b - q}`}
      />
    </>
  );
}
