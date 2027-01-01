// Photographing. The picture so far fills the window and the edge is the time it is taking.
import { useEffect, useRef, type ReactNode } from "react";
import type { ImagingRun, PlanView } from "../api";
import { guarded, photograph } from "../actions";
import type { Night } from "../console";
import { asTaken } from "../darks";
import { exactly, itself } from "../framing";
import {
  asking,
  calledHere,
  cutAt,
  inTheChat,
  knownAs,
  lastPhoto,
  lead,
  moving,
  panelOf,
  planning,
  planOver,
  progress,
  running,
  runName,
  saidWho,
  shootView,
  stirring,
  type Part,
  type View,
} from "../guide";
import type { Slots } from "../look/Frame";
import { flat, tidy, type Box } from "../look/edge";
import { Icon, Mark } from "../look/icons";
import { cover, footOf, Photo } from "../look/Photo";
import { Framed, Portrait, Thumb } from "../parts/Chart";
import { SoFar } from "../parts/CleanUp";
import { lookCloser, TAP } from "../parts/Closer";
import { FinderView, LiveSince } from "../parts/Finder";
import { HillMarks, hillOf, siteOf } from "../parts/hill";
import { Little, Panels } from "../parts/Panels";
import { Rest } from "../parts/Rest";
import { Timeline } from "../parts/scale";
import { asked, lasting } from "../parts/Lengths";
import { finishedRun, named, useRuns } from "../parts/runs";
import { getShots, stackUrl, takenBy, useShots } from "../parts/shots";
import { followed, gridOf, itemsOf, placeOf, type Panel } from "../mosaic";
import { spoken, type Choice } from "../plan";
import { justFinished } from "../done";
import { allRows, happened } from "../got";
import { mosaicId } from "../several";
import { MOON, theMoon } from "../sky/moon";
import { nearby } from "../sky/nearby";
import { SIGHTS } from "../sky/sights";
import { getUi, setUi, type Ui } from "../ui";
import { capital, clock, count, span } from "../words";
import { asChoice, frameOf, highest, meet, sightOf } from "./Choose";
import { lying } from "../laid";
import { coverOf } from "./Mosaic";
import { moveSlots } from "./Move";

/** What fills the window until there is a picture to show. */
interface Waiting {
  scene: string;
  picture: (box: Box, floor: number) => ReactNode;
  caption: ReactNode;
}
const STARTED = new Set<ImagingRun["state"]>(["stacking", "going_back", "paused_by_tracker", "ended"]);

export function shootSlots(n: Night, ui: Ui): Slots {
  const run = n.imaging?.run;
  const target = n.session?.target;
  const view = saidWho(n, shootView(n));
  const over = planOver(n);
  const mine =
    run != null &&
    (run.state !== "ended" ||
      target == null ||
      target.id === run.target.id ||
      // Ended on its way to the next target, a night's last picture is still that of the one before.
      (over != null && run.by === "plan"));

  const last = justFinished(n);
  // The way there looks the same whether it was asked for by an eye or a camera.
  if (run?.state === "slewing" && moving(n))
    return withPanels(n, ui, {
      ...moveSlots(n),
      ...(last != null && staying(n, last)),
      view,
      sheet: leadRoom(view),
      work: <Lead n={n} />,
    });
  // It puts itself away, and that is something to see from outside.
  if (n.alone?.state === "resting" && moving(n))
    return { ...moveSlots(n), view, sheet: "low", turn: "scope", work: undefined };
  // A night plan's own moves are to its next target, or away to rest: neither is the target of the last one.
  const plan = planning(n);
  if (plan != null && running(n) == null)
    return withPanels(n, ui, {
      ...moveSlots(n),
      ...(last != null && staying(n, last)),
      view,
      sheet: roomFor(n, plan),
      turn: "scope",
      work: plan.state === "resting" ? undefined : <Tonight n={n} ui={ui} plan={plan} />,
      setting: atTheEnd(plan),
    });

  const site = siteOf(n.session?.site);
  const sight = target != null ? choiceOf(n) : null;
  const hill = sight != null && site != null ? hillOf(sight, site, n.now) : null;
  const frame = frameOf(n);
  // While the next photo is on its way, the last one that has come in stays.
  const { on } = n.photos;
  const latest = lastPhoto(n)?.preview ?? (on != null && on.began >= (run?.started_at ?? 0) ? on.src : undefined);
  const shot = run != null && mine ? latest : undefined;
  const floor = (box: Box) => (hill != null ? hill.edge(box.w / 2, box) : 0);
  // Of the one that a power cut has ended nobody knows any more for how long it was to be. So the button says for how
  // long the next one is.
  const length = !mine && view.main?.deed === "run.start" && sight != null ? lasting(n, ui, sight).picked : undefined;
  if (length != null) view.main!.label += `, ${spoken(length)}`;
  const asFar = () => (running(n) != null ? (progress(n, run!).endsAt ?? n.now + run!.settings.duration_s) : undefined);
  const until = length?.ends ?? asFar();
  const ready = running(n) != null && view.quiet === true;
  const waiting: Waiting = {
    scene: shot != null ? "frame" : sight != null ? `frame ${sight.id}` : "finder",
    picture: (box, floor) =>
      shot != null ? (
        <Photo
          src={shot}
          alt="The camera's last photo"
          place={cover(box, { floor, turn: true, over: getUi().upright })}
          round={footOf(box, hill?.edge ?? flat)}
        />
      ) : sight == null ? (
        <FinderView box={box} />
      ) : frame != null ? (
        <Framed sight={sight} box={box} floor={floor} frame={frame} />
      ) : (
        <Portrait sight={sight} box={box} floor={floor} round={footOf(box, hill?.edge ?? flat)} />
      ),
    caption:
      shot != null ? (
        <span>The camera's last photo</span>
      ) : sight != null ? (
        <span>Camera frame</span>
      ) : (
        <LiveSince n={n} />
      ),
  };
  // Between two of its photographs the picture so far stays.
  const begun = run != null && (STARTED.has(run.state) || run.alone === "between");
  if (run != null && mine && (stackUrl(n) != null ? begun : run.state === "stacking"))
    return withPanels(n, ui, growing(n, ui, waiting));
  return withPanels(n, ui, {
    scene: waiting.scene,
    // What it asks about the focus stands where the steps were and will be again, so the picture stays as it is.
    sheet: over != null ? roomFor(n, over) : ready ? leadRoom(view) : asking(n) ? "pair" : "low",
    turn: running(n) != null && !asking(n) ? "scope" : "you",
    loud: stirring(n),
    view,
    onMain:
      length != null
        ? () => guarded(`Photograph ${calledHere(n, target)}`, () => void photograph(null, asked(length, ui)))
        : undefined,
    work: over != null ? <Tonight n={n} ui={ui} plan={over} /> : ready ? <Lead n={n} /> : undefined,
    setting: over != null ? atTheEnd(over) : undefined,
    picture: (box) => waiting.picture(box, floor(box)),
    caption: waiting.caption,
    edge: hill?.edge ?? flat,
    marks:
      hill != null && sight != null && site != null
        ? (box) => (
            <HillMarks
              box={box}
              hill={hill}
              target={sight}
              site={site}
              now={n.now}
              plan={until != null ? { from: n.now, to: until } : undefined}
            />
          )
        : undefined,
    ...(last != null && staying(n, last)),
  });
}

/** Whether a photograph is kept anywhere: on this phone, or on the telescope's computer. */
const canOpen = (run: string) => getShots().has(run) || finishedRun(run) != null;

/** The picture that a night's list has just finished, while it goes on to the next. */
const staying = (n: Night, { url, name, run, held }: NonNullable<ReturnType<typeof justFinished>>): Partial<Slots> => {
  const kept = run != null && canOpen(run);
  const words = held ? "so far" : "just finished";
  // Of a mosaic's panel the name says which one it is.
  const target = takenBy(n)?.target.name ?? name;
  return {
    scene: "photo",
    picture: (box) => (
      <SoFar
        target={target}
        src={url}
        alt={`${name}, ${words}`}
        place={cover(box, { turn: true, over: getUi().upright })}
        round={footOf(box, flat)}
      />
    ),
    onPicture: kept ? () => lookCloser(target, run) : undefined,
    caption: <span>{`${named(name)}, ${words}${kept ? `. ${TAP}` : ""}`}</span>,
    edge: flat,
    marks: undefined,
  };
};

/** How far the sheet comes up, and how much there is room for then between its words and its small buttons. */
const SHEETS = [
  ["low", 0],
  ["rows", 48],
  ["pair", 80],
  [undefined, 128],
  ["tall", Infinity],
] as const;
/**
 * The steps up to the first photo, with a line over them or without, and with small buttons under them or without. The
 * first of what it offers is the wide one.
 */
const leadRoom = ({ line, more }: View) =>
  (["rows", "pair", undefined] as const)[Number(line != null) + Number(more.length > 1)];
/** How far the sheet has to come up for the whole of a night's list. */
const roomFor = ({ kept, now }: Night, plan: PlanView) => {
  // One target by itself has no row: all of it is said above.
  const rows = plan.items.length > 1 ? 40 * allRows(kept, plan).length : 0;
  // What a power cut left behind takes a line or two more to say.
  const cut = plan.state === "ended" && plan.items.some((i) => (i.cut_runs?.length ?? 0) > 0);
  // While it goes on, what is said over it runs to a second line.
  const need = rows + 26 * happened(plan, now).length + 44 * Number(goesOn(plan)) + 48 * Number(cut);
  return SHEETS.find(([, room]) => need <= room)![0];
};
const goesOn = (plan: PlanView) => plan.state !== "ended" && plan.state !== "resting";
/** Until it begins to end, what is to be done with the telescope then can still be changed. */
const atTheEnd = (plan: PlanView) => (goesOn(plan) ? <Rest away={plan.rest_at_end} to={plan.rest} /> : undefined);

/**
 * The mosaic whose panels somebody has asked to see, by its place among them: the one that is photographed through all
 * of its panels, and any other for as long as this photograph lasts.
 */
function openMap(n: Night, ui: Ui, plan: PlanView | null): number | undefined {
  const run = n.imaging?.run;
  const at = plan?.mosaics?.findIndex(({ name }) => name === ui.panels?.of) ?? -1;
  const on = run != null ? panelOf(n, run)?.mosaic : undefined;
  return at >= 0 && (at === on || ui.panels?.run === (run?.id ?? null)) ? at : undefined;
}

/**
 * All of a mosaic's panels, small, in a corner of the picture of one of them: how far it has got, at a glance. A tap
 * puts the two in each other's place, and then each panel says what it has. While there is no picture of that one yet
 * they fill the window by themselves. Those of another mosaic on the list come up with a tap on its row.
 */
function withPanels(n: Night, ui: Ui, slots: Slots): Slots {
  const run = n.imaging?.run;
  const at = run != null ? panelOf(n, run) : null;
  const plan = at?.plan ?? planOver(n) ?? planning(n);
  const open = openMap(n, ui, plan);
  const which = open ?? at?.mosaic;
  const mosaic = which != null ? plan?.mosaics?.[which] : undefined;
  const sight = mosaic != null ? sightOf(mosaic.name, n.now) : null;
  if (mosaic != null && sight == null) meet(mosaic.name);
  if (plan == null || which == null || mosaic == null || sight == null) return slots;
  const grid = gridOf(mosaic);
  const lies = lying(n.laid, grid, plan);
  if (lies == null) return slots;
  const all = followed(plan, which);
  const panels = itemsOf(plan, which).map((i) => plan.items[i]!);
  /** A tap on a panel brings its last picture up close. */
  const door = (number: number) => {
    const item = panels.find((i) => i.panel!.number === number);
    const run = item?.saved_runs?.filter(canOpen).at(-1);
    if (run == null) return {};
    return { name: capital(placeOf(plan, item!)), open: () => lookCloser(item!.name, run) };
  };
  const exposure = (asTaken(n.imaging!).settings?.exposure_ms ?? Infinity) / 1000;
  const edge = slots.edge ?? flat;
  const photo = stackUrl(n) ?? justFinished(n)?.url ?? lastPhoto(n)?.preview;
  const alone = which === at?.mosaic && slots.scene.startsWith("frame ");
  const large = open != null || alone;
  // Of what is on there may be no picture yet, and then its stars stand for it.
  const on = which === at?.mosaic ? sight : (choiceOf(n) ?? sight);
  const corner = (box: Box) => {
    const side = box.wide ? 132 : 84;
    // The picture is as wide as it is high there, whatever the mosaic is.
    const part = side / Math.max(grid.columns, grid.rows);
    const [w, h] = large ? [side, side] : [grid.columns * part, grid.rows * part];
    const right = box.w - box.m;
    const foot = Math.max(...[0, 0.5, 1].map((s) => edge(right - s * w, box))) + (box.wide ? 22 : 14);
    return { x: right - w, y: box.h - foot - h, w, h };
  };
  return {
    ...slots,
    scene: large ? `panels ${mosaic.name}` : slots.scene,
    onPicture: large ? undefined : slots.onPicture,
    picture: (box) => {
      const { x, y, w, h } = corner(box);
      return (
        <>
          {large ? (
            <Panels
              grid={grid}
              lies={lies}
              sight={sight}
              box={box}
              floor={highest(edge, box)}
              beside={alone ? undefined : [x, y]}
              square={(i) => ({ ...squareFor(all[i - 1]!, exposure), ...door(i) })}
            />
          ) : (
            slots.picture(box)
          )}
          {!alone && (
            <button
              className="swap"
              aria-label={large ? "Show the picture" : "Show all panels"}
              style={{ left: tidy(x), top: tidy(y), width: tidy(w), height: tidy(h) }}
              onClick={() => setUi({ panels: large ? null : { of: mosaic.name, run: run?.id ?? null } })}
            >
              {!large ? (
                <Little columns={grid.columns} rows={grid.rows} panels={all} />
              ) : photo != null ? (
                <SoFar
                  target={takenBy(n)?.target.name ?? mosaic.name}
                  src={photo}
                  alt=""
                  place={cover({ w, h, wide: false }, {})}
                />
              ) : (
                <Thumb sight={on} size={w} />
              )}
            </button>
          )}
        </>
      );
    },
    // The way across the sky is drawn on the sky, and that is not what is there now.
    marks: large && slots.scene === "sky" ? undefined : slots.marks,
    caption: large ? (
      <span>
        {mosaicId(mosaic.name)}, {coverOf(lies)}
        {panels.some((i) => door(i.panel!.number).open != null) && (
          <span className="tap">. Tap a panel to look closer.</span>
        )}
      </span>
    ) : (
      slots.caption
    ),
  };
}

/**
 * What one panel has got so far. Its time goes by under cloud too: where its photos, of `exposure` seconds each, are far
 * too few for that, it has what they add up to.
 */
function squareFor({ state, seconds, photos, of }: Panel, exposure: number) {
  if (state === "out") return { words: "Out", as: "out" };
  if (photos === 0) return { words: state === "done" ? "Done" : "", as: state };
  const light = photos * exposure;
  const got = light < seconds / 2 ? light : seconds;
  const words = got >= 60 ? span(got) : count(photos, "photo");
  return {
    // Of more nights than one, what it has of all of them, for as long as it is not done.
    words: of != null && state !== "done" ? `${words} of ${span(of)}` : words,
    short: String(Math.round(got / 60)),
    as: state,
  };
}

/** What has to happen before the first photo counts, and how far it has got. */
function Lead({ n }: { n: Night }) {
  const run = running(n);
  return run != null ? (
    <ul className="gear">
      {lead(n, run).map((part) => (
        <Row key={part.name} part={part} />
      ))}
    </ul>
  ) : null;
}

const MARKS = { done: "up", now: "waiting", ahead: "ahead", none: "look" } as const;
function Row({ part, onTap }: { part: Part; onTap?: (() => void) | undefined }) {
  const row = (
    <>
      <Mark state={MARKS[part.state]} />
      <b>
        {part.name}
        {part.also != null && <i> {part.also}</i>}
      </b>
      <span>{part.words}</span>
    </>
  );
  return (
    <li data-state={part.state}>
      {onTap == null ? (
        row
      ) : (
        <button className="door" onClick={onTap}>
          {row}
          <Icon name="next" />
        </button>
      )}
    </li>
  );
}

/** What people call a target, where the page knows. */
const known = (id: string) => SIGHTS.find((s) => s.id === id)?.name || undefined;
/** Its name on the list, and beside it what else it goes by. A place that was typed in has its numbers there. */
function titled({ name, of = name }: Part): Pick<Part, "name" | "also"> {
  const near = nearby(of);
  return near != null ? { name: near, also: name } : { name, also: known(of) };
}

/**
 * A night's list while it goes on, and what came of it. However long it is, the one that is on stays in sight. A tap on a
 * mosaic shows how far each of its panels has got, and one on what is done its picture, where there is one to be had.
 */
function Tonight({ n, ui, plan }: { n: Night; ui: Ui; plan: PlanView }) {
  // Which of them can be opened changes with these.
  useShots();
  useRuns();
  const rows = allRows(n.kept, plan);
  const shown = plan.mosaics?.[openMap(n, ui, plan) ?? -1]?.name;
  const door = ({ name, mosaic: of, runs = [] }: (typeof rows)[number]) => {
    if (of != null && sightOf(of, n.now) != null)
      return () => setUi({ panels: of === shown ? null : { of, run: n.imaging?.run?.id ?? null } });
    const run = runs.filter(canOpen).at(-1);
    return run != null ? () => lookCloser(name, run) : undefined;
  };
  const at = plan.state === "ended" ? 0 : rows.findIndex((part) => !part.past);
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = ref.current?.children[at] as HTMLElement | undefined;
    // With the one before it, which shows that there is more above.
    if (row != null) ref.current!.scrollTop = row.offsetTop - row.offsetHeight;
  }, [at]);
  return (
    <ul className="gear night" ref={ref}>
      {rows.map((part, i) => (
        <Row key={i} part={{ ...part, ...titled(part) }} onTap={door(part)} />
      ))}
      {happened(plan, n.now).map(({ words, when }) => (
        <li key={words} className="was">
          <span>{words}</span>
          <span>{when}</span>
        </li>
      ))}
    </ul>
  );
}

export function choiceOf(n: Night, target = n.session?.target): Choice | null {
  if (target == null) return null;
  const site = siteOf(n.session?.site);
  if (site != null && knownAs(n, target) === MOON) return asChoice(theMoon(site, n.now), n);
  const id = itself(exactly(target));
  const sight = SIGHTS.find((s) => s.id === id) ?? {
    id,
    name: target.common_names[0] ?? "",
    kind: "star" as const,
    ra: target.ra_deg,
    dec: target.dec_deg,
    size: [target.major_arcmin ?? 1, target.minor_arcmin ?? 1] as [number, number],
    pa: target.pa_deg,
    mag: target.mag,
    look: 1 as const,
    shoot: 1 as const,
    note: "",
  };
  return asChoice(sight, n);
}

// ---------------------------------------------------------------- the picture so far

function growing(n: Night, ui: Ui, waiting: Waiting): Slots {
  const run = n.imaging!.run!;
  const view = shootView(n);
  const p = progress(n, run);
  const over = run.state === "ended";
  const from = run.stacking_since ?? run.started_at;
  // A plain stack without an end is as long as it has been so far.
  const endless = run.bare != null && !over && p.endsAt == null;
  const to = over ? run.ended!.at : endless ? n.now : Math.max(n.now + 60, p.endsAt ?? n.now + 60);
  const url = stackUrl(n);
  const plan = planOver(n) ?? (run.by === "plan" ? planning(n) : null);
  const several = plan != null && plan.items.length > 1;
  const name = named(runName(n, run));
  return {
    scene: url != null ? "photo" : waiting.scene,
    sheet: plan == null ? (over && view.more.length > 1 ? "rows" : "low") : roomFor(n, plan),
    turn: over || view.main != null ? "you" : "scope",
    loud: stirring(n),
    view,
    picture: (box) =>
      url != null ? (
        <SoFar
          target={run.target.name}
          src={url}
          alt={`${capital(runName(n, run))} so far, ${count(p.stacked, "photo")} stacked`}
          place={cover(box, { turn: true, over: getUi().upright })}
          round={footOf(box, flat)}
        />
      ) : (
        waiting.picture(box, 0)
      ),
    onPicture: url != null ? () => lookCloser(run.target.name, run.id) : undefined,
    caption:
      url == null ? waiting.caption : <span>{`${name}${inTheChat(n) ? ", asked for in the chat" : ""}. ${TAP}`}</span>,
    marks: (box) => (
      <Timeline
        box={box}
        from={from}
        to={to}
        now={over ? to : n.now}
        last={
          over
            ? `Ended ${clock(to)}`
            : p.endsAt == null
              ? endless
                ? `Since ${clock(from)}`
                : undefined
              : // With others to come, that is only when this one is done. One that is cut short then is not.
                several
                ? cutAt(n, run) === p.endsAt
                  ? `Until ${clock(p.endsAt)}`
                  : `${panelOf(n, run) != null ? "Panel" : capital(runName(n, run))} done ${clock(p.endsAt)}`
                : `Done ${clock(p.endsAt)}`
        }
      />
    ),
    work: several ? <Tonight n={n} ui={ui} plan={plan} /> : undefined,
    setting: several ? atTheEnd(plan) : undefined,
  };
}
