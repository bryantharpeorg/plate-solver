// Photographing. The picture so far fills the window and the edge is the time it is taking.
import { useEffect, useRef, type ReactNode } from "react";
import type { ImagingRun, PlanView } from "../../api";
import { brighten, guarded, photograph } from "../actions";
import type { Night } from "../console";
import { warm } from "../gear";
import {
  cutAt,
  IN_CHAT,
  inTheChat,
  lastPhoto,
  lead,
  moving,
  panelOf,
  paused,
  planning,
  planOver,
  lost,
  progress,
  running,
  runName,
  shootView,
  short,
  stackOf,
  stirring,
  wholeOf,
  type Part,
  type View,
} from "../guide";
import type { Slots } from "../look/Frame";
import { flat, tidy, type Box } from "../look/edge";
import { Mark } from "../look/icons";
import { cover, Photo } from "../look/Photo";
import { keepPrint, shrink } from "../parts/album";
import { Framed, Portrait, Thumb } from "../parts/Chart";
import { FinderView, LiveSince } from "../parts/Finder";
import { HillMarks, hillOf, siteOf } from "../parts/hill";
import { Little, Panels } from "../parts/Panels";
import { Timeline } from "../parts/scale";
import { asked, lasting } from "../parts/Lengths";
import { followed, gridOf, type Panel } from "../mosaic";
import type { Choice } from "../plan";
import { mosaicId, tonightsRows } from "../several";
import { SIGHTS } from "../sky/sights";
import { open, setUi, type Ui } from "../ui";
import { clock, count, sentence, span } from "../words";
import { asChoice, frameOf, highest, meet, sightOf } from "./Choose";
import { coverOf } from "./Mosaic";
import { moveSlots } from "./Move";

/** The stack's own picture, once there is one. The console gives it a new number each time it is drawn again. */
export function stackUrl(n: Night): string | null {
  const stack = stackOf(n);
  return stack?.preview != null ? `${stack.preview}&of=${encodeURIComponent(stack.id)}` : null;
}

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
  const view = shootView(n);
  if (view.tone === "busy" && view.line == null && inTheChat(n)) view.line = IN_CHAT;
  const over = planOver(n);
  const mine =
    run != null &&
    (run.state !== "ended" ||
      target == null ||
      target.id === run.target.id ||
      // Ended on its way to the next target, a night's last picture is still that of the one before.
      (over != null && run.by === "plan"));

  // The way there looks the same whether it was asked for by an eye or a camera.
  if (run?.state === "slewing" && moving(n))
    return withPanels(n, ui, { ...moveSlots(n), view, sheet: leadRoom(view), work: <Lead n={n} /> });
  // A night plan's own moves are to its next target, or away to rest: neither is the target of the last one.
  const plan = planning(n);
  if (plan != null && running(n) == null)
    return withPanels(n, ui, {
      ...moveSlots(n),
      view,
      sheet: roomFor(plan),
      turn: "scope",
      work: plan.state === "resting" ? undefined : <Tonight plan={plan} />,
    });

  const site = siteOf(n.session?.site);
  const sight = target != null ? choiceOf(n) : null;
  const hill = sight != null && site != null ? hillOf(sight, site, n.now) : null;
  const frame = frameOf(n);
  const shot = run != null && mine ? lastPhoto(n)?.preview : undefined;
  const floor = (box: Box) => (hill != null ? hill.edge(box.w / 2, box) : 0);
  // Before it starts, the button says for how long. What it asks for is then just that.
  const length = !mine && view.main?.deed === "run.start" && sight != null ? lasting(n, ui, sight).picked : undefined;
  if (length != null) view.main!.label += `, ${length.label[0]!.toLowerCase()}${length.label.slice(1)}`;
  const until = length?.ends ?? (run != null && run.state !== "ended" ? n.now + run.settings.duration_s : undefined);
  const ready = running(n) != null && view.quiet === true;
  const waiting: Waiting = {
    scene: shot != null ? "frame" : sight != null ? `frame ${sight.id}` : "finder",
    picture: (box, floor) =>
      shot != null ? (
        <Photo src={shot} alt="The camera's last photo" place={cover(box, { floor, turn: true })} />
      ) : sight == null ? (
        <FinderView box={box} />
      ) : frame != null ? (
        <Framed sight={sight} box={box} floor={floor} frame={frame} />
      ) : (
        <Portrait sight={sight} box={box} floor={floor} />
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
  if (run != null && mine && (stackUrl(n) != null ? STARTED.has(run.state) : run.state === "stacking"))
    return withPanels(n, ui, growing(n, waiting));
  return withPanels(n, ui, {
    scene: waiting.scene,
    sheet: over != null ? roomFor(over) : ready ? leadRoom(view) : "low",
    turn: running(n) != null && !paused(n) ? "scope" : "you",
    loud: stirring(n),
    view,
    onMain:
      length != null
        ? () => guarded(`Photograph ${short(target)}`, () => void photograph(null, asked(length, ui)))
        : undefined,
    work: over != null ? <Tonight plan={over} /> : ready ? <Lead n={n} /> : undefined,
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
  });
}

const SHEETS = ["low", "rows", "pair", undefined, "tall"] as const;
/** The steps up to the first photo, with a line over them or without. */
const leadRoom = (view: View) => (view.line != null ? "pair" : "rows");
/**
 * How far the sheet has to come up for the whole of a night's list. `more`: it offers something besides what can be
 * done with the picture, and that takes a second line of small buttons.
 */
const roomFor = (plan: PlanView, more = false) => {
  const { length } = tonightsRows(plan);
  const step = length > 2 ? 4 : more ? 3 : length > 1 ? 2 : plan.items.length > 1 ? 1 : 0;
  // What a power cut left behind takes a line or two more to say.
  const cut = plan.state === "ended" && plan.items.some((i) => (i.cut_runs?.length ?? 0) > 0);
  return SHEETS[Math.min(step + Number(cut), SHEETS.length - 1)];
};

/**
 * All of a mosaic's panels, small, in a corner of the picture of one of them: how far it has got, at a glance. A tap
 * puts the two in each other's place, and then each panel says what it has. While there is no picture of that one yet
 * they fill the window by themselves.
 */
function withPanels(n: Night, ui: Ui, slots: Slots): Slots {
  const run = n.imaging?.run;
  const at = run != null ? panelOf(n, run) : null;
  const mosaic = at?.plan.mosaics?.[at.mosaic];
  const sight = mosaic != null ? sightOf(mosaic.name, n.now) : null;
  if (mosaic != null && sight == null) meet(mosaic.name);
  if (at == null || mosaic == null || sight == null) return slots;
  const all = followed(at.plan, at.mosaic);
  const exposure = (n.imaging?.settings?.exposure_ms ?? Infinity) / 1000;
  const grid = gridOf(mosaic);
  const edge = slots.edge ?? flat;
  const photo = stackUrl(n) ?? lastPhoto(n)?.preview;
  const alone = slots.scene.startsWith("frame ");
  const large = ui.panels || alone;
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
    picture: (box) => {
      const { x, y, w, h } = corner(box);
      return (
        <>
          {large ? (
            <>
              <Panels
                grid={grid}
                sight={sight}
                box={box}
                floor={highest(edge, box)}
                beside={alone ? undefined : [x, y]}
                square={(i) => squareFor(all[i - 1]!, exposure)}
              />
              <Keeper n={n} />
            </>
          ) : (
            slots.picture(box)
          )}
          {!alone && (
            <button
              className="swap"
              aria-label={large ? "Show the picture" : "Show all panels"}
              style={{ left: tidy(x), top: tidy(y), width: tidy(w), height: tidy(h) }}
              onClick={() => setUi({ panels: !large })}
            >
              {!large ? (
                <Little columns={grid.columns} rows={grid.rows} panels={all} />
              ) : photo != null ? (
                <img src={photo} alt="" />
              ) : (
                <Thumb sight={sight} size={w} />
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
        {mosaicId(mosaic.name)}, {coverOf(grid)}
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
function squareFor({ state, seconds, photos }: Panel, exposure: number) {
  if (state === "out") return { words: "Out", as: "out" };
  if (photos === 0) return { words: state === "done" ? "Done" : "", as: state };
  const light = photos * exposure;
  const got = light < seconds / 2 ? light : seconds;
  return {
    words: got >= 60 ? span(got) : count(photos, "photo"),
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
        <Row key={part.name} part={part} now="waiting" />
      ))}
    </ul>
  ) : null;
}

const Row = ({ part, now }: { part: Part; now: "waiting" | "look" }) => (
  <li data-state={part.state}>
    <Mark state={part.state === "done" ? "up" : part.state === "now" ? now : "ahead"} />
    <b>
      {part.name}
      {part.also != null && <i> {part.also}</i>}
    </b>
    <span>{part.words}</span>
  </li>
);

/** What people call a target, where the page knows. */
const known = (id: string) => SIGHTS.find((s) => s.id === id)?.name || undefined;

/** A night's list while it goes on, and what came of it. However long it is, the one that is on stays in sight. */
function Tonight({ plan }: { plan: PlanView }) {
  const rows = tonightsRows(plan);
  const over = plan.state === "ended";
  const at = over ? 0 : rows.findIndex((part) => part.state !== "done");
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = ref.current?.children[at] as HTMLElement | undefined;
    // With the one before it, which shows that there is more above.
    if (row != null) ref.current!.scrollTop = row.offsetTop - row.offsetHeight;
  }, [at]);
  return (
    <ul className="gear night" ref={ref}>
      {rows.map((part, i) => (
        <Row key={i} part={{ ...part, also: known(part.of ?? part.name) }} now={over ? "look" : "waiting"} />
      ))}
    </ul>
  );
}

function choiceOf(n: Night): Choice | null {
  const target = n.session?.target;
  if (target == null) return null;
  const sight = SIGHTS.find((s) => s.id === short(target)) ?? {
    id: short(target),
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

const LIGHTS = [10, 30, 90];

/** One step brighter, round to the start. The console draws the picture again; the photos are untouched. */
function light(n: Night): number {
  const now = stackOf(n)?.options.stretch ?? LIGHTS[0]!;
  return LIGHTS.find((l) => l > now * 1.05) ?? LIGHTS[0]!;
}

/** What is being photographed, by the name people know and its number: "Orion Nebula, M42". */
function fullName(n: Night, run: ImagingRun): string {
  const name = runName(n, run);
  const called = known(name);
  return called != null ? `${called}, ${name}` : name;
}

function growing(n: Night, waiting: Waiting): Slots {
  const run = n.imaging!.run!;
  const view = shootView(n);
  const p = progress(n, run);
  const over = run.state === "ended";
  const from = run.stacking_since ?? run.started_at;
  const to = over ? run.ended!.at : Math.max(n.now + 60, p.endsAt ?? n.now + 60);
  const url = stackUrl(n);
  const plan = planOver(n) ?? (run.by === "plan" ? planning(n) : null);
  const several = plan != null && plan.items.length > 1;
  const live = run.state === "stacking";
  return {
    scene: url != null ? "photo" : waiting.scene,
    sheet: plan == null ? (over && view.more.length > 1 ? "rows" : "low") : roomFor(plan, over && view.more.length > 0),
    turn: over || view.main != null ? "you" : "scope",
    loud: stirring(n),
    view: live
      ? {
          ...view,
          line: [view.line, facts(n, run)].filter(Boolean).join(" "),
          more: slipped(n, run) ? [...view.more, { deed: "focus.start", label: "Focus again" }] : view.more,
        }
      : view,
    picture: (box) =>
      url != null ? (
        <>
          <Photo
            src={url}
            alt={`${runName(n, run)} so far, ${count(p.stacked, "photo")} stacked`}
            place={cover(box, { turn: true })}
          />
          <Keeper n={n} />
        </>
      ) : (
        waiting.picture(box, 0)
      ),
    // While it photographs its own line is full, and the name of what it is on has room to spare.
    caption:
      url == null ? (
        waiting.caption
      ) : (
        <span>{`${fullName(n, run)}${inTheChat(n) ? ", asked for in the chat" : ""}`}</span>
      ),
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
              ? undefined
              : // With others to come, that is only when this one is done. One that is cut short then is not.
                several
                ? cutAt(n, run) === p.endsAt
                  ? `Until ${clock(p.endsAt)}`
                  : `${panelOf(n, run) != null ? "Panel" : run.target.name} done ${clock(p.endsAt)}`
                : `Done ${clock(p.endsAt)}`
        }
      />
    ),
    work: several ? <Tonight plan={plan} /> : undefined,
    aside: url != null && (
      <>
        {/* In the last seconds a change of light could come too late, and begin a new stack. */}
        {!over && (p.left == null || p.left > 5) && (
          <button className="quiet" onClick={() => void brighten(light(n))}>
            {light(n) === LIGHTS[0] ? "Darker" : "Brighter"}
          </button>
        )}
        <button className="quiet" onClick={() => open("picture")}>
          Look closer
        </button>
        {over && <SavePicture n={n} />}
      </>
    ),
  };
}

/**
 * The photos' stars have grown well past what the run's own check found. The console throws away what is softer
 * than the photos before it, so a focuser that slipped right after the check shows nowhere else. On real nights
 * the photos came to between 0.8 and 1.3 times the check.
 */
function slipped(n: Night, run: ImagingRun): boolean {
  const now = stackOf(n)?.focus_median_arcsec;
  const { reading, unit } = run.focus ?? {};
  const scale = unit === "px" ? n.imaging?.focus?.arcsec_per_px : 1;
  return now != null && reading != null && scale != null && now > 1.4 * reading * scale;
}

/** What would be worth knowing if it went wrong, said while it is going right. */
function facts(n: Night, run: ImagingRun): string | undefined {
  if (slipped(n, run)) return "The stars have gone soft since it began.";
  const temp = n.imaging?.settings?.cooler_on ? n.imaging.status?.temp_c : null;
  const focus = { good: "Focus sharp", slightly_soft: "Focus a little soft", clearly_out: "Focus is out" }[
    run.focus?.verdict as string
  ];
  // Read before the first photo, the focus says nothing once photos are being thrown away as soft. And with no
  // stars matched for a while the console's error is a nought, which is not the same as steady.
  const soft = (run.subs.dropped.soft ?? 0) > 0;
  const rms = lost(n) ? null : n.session?.track?.readout?.rms_arcsec;
  const said = [
    soft ? null : focus?.toLowerCase(),
    rms ? (rms < 6 ? "tracking steady" : "tracking a little loose") : null,
    temp != null ? `camera at ${Math.round(temp)} °C`.replace("-", "−") : warm(n) ? "camera not cooled" : null,
  ].filter(Boolean);
  return said.length > 0 ? sentence(said.join(", ")) : undefined;
}

export function SavePicture({ n }: { n: Night }) {
  const url = stackUrl(n);
  const run = n.imaging?.run;
  if (url == null || run == null) return null;
  return (
    <a className="quiet" href={url} download={`${runName(n, run).replaceAll(/,? /g, "-")}.jpg`}>
      Save picture
    </a>
  );
}

/** Puts the picture in this phone's album now and then, so the list has your own photo in it. */
function Keeper({ n }: { n: Night }) {
  const stack = stackOf(n);
  const run = n.imaging?.run;
  // A panel is a place beside the target, with no name anybody would look it up by. Only the middle one is the target.
  const beside = run != null && wholeOf(n, run.target.name) !== run.target.name;
  const enough = stack != null && !beside && (stack.stacked >= 20 || stack.state === "ended");
  const mark = enough ? `${stack.id} ${stack.state} ${Math.floor(Math.log2(Math.max(1, stack.stacked)))}` : null;
  const url = stackUrl(n);
  useEffect(() => {
    if (mark == null || url == null || run == null || stack == null) return;
    const img = new Image();
    img.onload = () => {
      const print = shrink(img, n.now, stack.stacked);
      const id = SIGHTS.find((s) => s.id === run.target.name)?.id ?? run.target.name;
      if (print != null) keepPrint(id, print);
    };
    img.src = url;
    // Once for each doubling, and once at the end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);
  return null;
}
