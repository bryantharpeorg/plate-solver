// Several targets in one night, so that nobody has to stay up for the next one. The page shares
// the night out, the console says what will come of it, and one button starts it.
import { useEffect } from "react";
import type { PlanRequestItem } from "../api";
import {
  act,
  agreed,
  arrange,
  ask,
  clearNight,
  guarded,
  leftOver,
  listed,
  mine,
  putAway,
  relist,
  startNight,
  takeOff,
  useDoing,
} from "../actions";
import { getNight, type Night } from "../console";
import { asFramed } from "../framing";
import { goesOnFrom } from "../got";
import { CARRY_ON, focused, unbegun } from "../guide";
import { lying } from "../laid";
import type { Slots } from "../look/Frame";
import { flat } from "../look/edge";
import { Icon } from "../look/icons";
import { LEAST_S, leastEach, MOST_PANELS, MOST_S } from "../mosaic";
import { Portrait, Thumb } from "../parts/Chart";
import { yours } from "../parts/Closer";
import { stretch } from "../parts/hill";
import { Panels } from "../parts/Panels";
import { Step } from "../parts/Pick";
import { Rest } from "../parts/Rest";
import { skyline, SkylineMarks, type Piece } from "../parts/skyline";
import { EachPhoto } from "../parts/Lengths";
import { visit } from "../place";
import { plainly } from "../position";
import {
  asking,
  BEGIN,
  between,
  comesTo,
  expected,
  hoursOf,
  loss,
  needOf,
  nightView,
  places,
  share,
  stepped,
  sunk,
  targetOf,
  tonights,
  tooLate,
  unfinished,
  type Turn,
  type Want,
  type Wanted,
} from "../several";
import { listName, nearby } from "../sky/nearby";
import { timesUp, tonight } from "../sky/tonight";
import { setUi, type Ui } from "../ui";
import { capital, count, every, minutes, span } from "../words";
import { chooseSlots, highest, meet, sightOf, terms } from "./Choose";
import { squareOf } from "./Mosaic";

/** The console sends a GoTo only this much above the lowest height it allows, in degrees. */
const MARGIN = 1;

/** When each of them can be photographed tonight. */
export function windows(list: Wanted[], n: Night, at: NonNullable<ReturnType<typeof terms>>, from: number): Want[] {
  const end = at.night!.dawn;
  return list.map((w) => {
    const sight = sightOf(targetOf(w), n.now);
    // Not known here, it is taken to be up: the console knows better, and says so.
    if (sight == null) return { ...w, from, until: end };
    const looked = { ...at, minAlt: at.minAlt + MARGIN };
    const it = tonight([sight], looked)[0];
    if (it == null) return { ...w, from: end, until: end };
    // A mosaic the console plans around goes by every stretch it is up in, and may have a window of its own.
    const whole =
      w.grid == null || w.grid.step ? [{ from: it.from ?? from, to: it.until ?? end }] : timesUp(sight, looked);
    const ups = whole
      .map((u): [number, number] => [Math.max(from, u.from), Math.min(end, u.to)])
      .filter(([a, b]) => a < b);
    const [first, last] = hoursOf(w.grid, ups, n.imaging?.relation?.turn_deg != null) ?? [end, end];
    return { ...w, from: first, until: last };
  });
}

/** Tonight's list, shared out. `turns` is how the page would do that, and `shown` how the night will go. */
export function sharedOut(n: Night, ui: Ui, at: NonNullable<ReturnType<typeof terms>>) {
  const plan = n.plan?.state === "ready" || unfinished(n.plan, n.now) ? n.plan : null;
  const sunset = n.now < at.night!.set ? at.night!.set : null;
  const from = sunset ?? n.now;
  const goesOn = leftOver(n);
  const wants = windows(listed(n), n, at, from).map((w): Want => ({ ...w, goesOn }));
  const turns = share(wants, from);
  const items = asking(turns, ui.keep, (id) => asFramed(ui.framings, id, n.now));
  // What the console expects is what will happen. By day it counts from this minute, and of what another night left it
  // still says what that night had time for: then the page's own sums stand in.
  const counts = plan?.state === "ready" || (plan?.night?.end ?? 0) > n.now;
  const shown = plan != null && counts && sunset == null && agreed(items) ? expected(plan) : turns;
  return { plan, sunset, from, wants, turns, items, shown };
}

export function nightSlots(n: Night, ui: Ui): Slots {
  const at = terms(n);
  const list = listed(n);
  // Nothing on it, or nowhere to see it from: the list of targets is where to begin.
  if (at?.night == null || list.length === 0) return chooseSlots(n, ui, { stage: "add", target: null });
  const { plan, sunset, from, wants, turns, items, shown } = sharedOut(n, ui, at);
  const picked = shown.find((t) => t.id === ui.picked) ?? shown[0]!;
  const sight = sightOf(targetOf(picked), n.now);
  // The console doesn't know what a panel has from a list before this one. This phone may.
  const { grid, had, goesOn } = wants.find((w) => w.id === picked.id) ?? picked;
  const lies = grid != null ? lying(n.laid, grid, n.plan) : undefined;
  const hours = stretch(at.night, n.now);
  // One piece for each of its times: another target's can lie between two of them.
  const pieces = shown
    .flatMap((t): Piece[] =>
      t.start == null
        ? []
        : (t.parts ?? [{ start: t.start, end: t.end! }]).map((part) => ({
            id: t.id,
            from: part.start,
            to: part.end,
            at: sightOf(targetOf(t), n.now),
          })),
    )
    .sort((a, b) => a.from - b.from);
  const edge = pieces.length > 0 ? skyline(pieces, at.site, hours) : flat;
  // Of one that is all done nothing is left, and what was said of that is not said of this one.
  const away = putAway({ plan });
  const keeps = items.some((i) => i.keep_subs);
  const { camera: sensor, settings } = n.imaging ?? {};
  // Of what another night left the console doesn't say yet what it will take.
  const need = plan?.state === "ended" && sensor && settings ? needOf(turns, ui.keep, sensor, settings) : undefined;
  const disk = need != null ? { ...plan!.disk, need_bytes: need } : plan?.disk;
  const low = sunk(wants, from);
  const late = sunset == null && tooLate(from, at.night.dawn);
  // Stopped to be changed, or by a hand on the tube, it is still the same night.
  const on = (n.plan?.state === "ended" && tonights(n.plan, n.now) && !unbegun(n.plan)) || n.now < (ui.held ?? 0);
  const begin = on ? CARRY_ON : BEGIN;
  const sunrise = at.night.rise;
  // Of a list that has ended: when a mosaic on it can go on, as long as nothing on it has been changed here.
  const waits = mine(n) ? [] : goesOnFrom(n.plan, n.now);
  const view = nightView(shown, { away, sunset, disk, keeps, sharp: focused(n), late, low, sunrise, begin, waits });
  const start = () => guarded(begin, () => void startNight(items));
  const photo = picked.grid == null ? yours(picked.id, n.now) : null;
  // To start all the same is this page's own, like its main button. Anything else is a plain deed.
  const small = view.more.map(({ deed, label }) => ({
    label,
    go: deed === "go.choose" ? start : () => void act(deed),
  }));
  const even = wants.map(({ own: _, subs: __, ...want }) => want);
  if (small.length === 0 && shown.some((t) => t.start == null) && share(even, from).every((t) => t.start != null))
    small.push({
      label: "Share the time evenly",
      go: () => relist(list.map(({ own: _, subs: __, ...w }) => w)),
    });
  return {
    scene: `night ${picked.id}`,
    turn: "you",
    sheet: "list",
    view: { ...view, more: [] },
    // What comes before that is a plain deed.
    onMain: view.main?.deed === "go.choose" ? start : undefined,
    picture: (box) =>
      sight == null ? null : grid != null && lies != null ? (
        <Panels
          grid={grid}
          lies={lies}
          sight={sight}
          box={box}
          floor={highest(edge, box)}
          square={(i) => squareOf({ grid, had, goesOn }, i, picked)}
        />
      ) : (
        <Portrait sight={sight} box={box} floor={highest(edge, box)} />
      ),
    onPicture: photo?.open,
    caption: <span>{sight == null ? "" : `${capital(listName(picked.id))}. ${photo?.words ?? "Star chart"}`}</span>,
    edge,
    marks: (box) => <SkylineMarks box={box} span={hours} pieces={pieces} edge={edge} picked={picked.id} now={n.now} />,
    work: (
      <>
        {/* It is told anew once the photograph is over that the console takes no list for. */}
        {ui.several != null && places(list) <= MOST_PANELS && <Telling key={n.alone?.state} items={items} />}
        <div className="list">
          {shown.map((t, i) => (
            <Slot
              key={`${t.id} ${i}`}
              t={t}
              n={n}
              here={t === picked}
              low={!late && low.includes(t.id)}
              want={wants.find((w) => w.id === t.id)}
              dawn={at.night!.dawn}
            />
          ))}
          <ul className="rows">
            <li>
              <button onClick={() => visit("add")}>
                Add another
                <span />
                <Icon name="next" />
              </button>
            </li>
            <li>
              <Rest away={away} to={plan?.rest} off={plan == null} />
            </li>
            <li>
              <EachPhoto n={n} />
            </li>
            <li>
              <Clear all={shown.length} />
            </li>
          </ul>
        </div>
      </>
    ),
    aside:
      small.length > 0
        ? small.map(({ label, go }) => (
            <button key={label} className="quiet" onClick={go}>
              {label}
            </button>
          ))
        : undefined,
  };
}

/** Keeps the console's list the same as the one on show. */
function Telling({ items }: { items: PlanRequestItem[] }) {
  const words = JSON.stringify(items);
  useEffect(() => {
    void arrange(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);
  return null;
}

/** Give one of them another length, and leave the others as they are. */
function give(id: string, own: number | null, n: Night) {
  relist(listed(n).map(({ subs: _, ...w }) => (w.id === id ? { ...w, own } : { ...w, ...(_ != null && { subs: _ }) })));
}

function Slot({
  t,
  n,
  here,
  low,
  want,
  dawn,
}: {
  t: Turn;
  n: Night;
  here: boolean;
  /** It is too low for the rest of the night. */
  low: boolean;
  want: Want | undefined;
  dawn: number;
}) {
  const target = targetOf(t);
  const sight = sightOf(target, n.now);
  useEffect(() => {
    if (sight == null) meet(target);
  }, [sight == null, target]);
  const known = sight != null && sight.name !== "" && sight.name !== target ? sight.name : nearby(target);
  const name = capital(plainly(t.id));
  const until = want?.until ?? 0;
  const [less, more] = [stepped(t, false, until), stepped(t, true, until)];
  const now =
    t.subs != null
      ? count(t.subs, "photo")
      : t.each != null
        ? span(t.each)
        : t.asked != null
          ? span(t.asked)
          : until < dawn
            ? "Until it's low"
            : "Until dawn";
  return (
    <div className="turn" data-on={here || undefined}>
      <button className="row" aria-current={here || undefined} onClick={() => setUi({ picked: t.id })}>
        {sight != null ? <Thumb sight={sight} size={52} /> : <span className="thumb" />}
        <b>{known ?? name}</b>
        <i>{known != null ? name : ""}</i>
        <span className="when">
          {t.start != null
            ? `${(t.parts ?? [{ start: t.start, end: t.end! }]).map((p) => between(p.start, p.end)).join(", then ")}, ${comesTo(t)}`
            : t.nightDone
              ? "Had its time for tonight"
              : low
                ? "Too low tonight"
                : "No time left for it"}
        </span>
      </button>
      {here && (
        <div className="tune">
          <Step
            now={t.grid != null ? `${now} each` : now}
            less={`Less time for ${plainly(t.id)}`}
            more={`More time for ${plainly(t.id)}`}
            onLess={less === undefined ? null : () => give(t.id, less, n)}
            onMore={more === undefined ? null : () => give(t.id, more, n)}
            // Asked for by the number of its photos, it has no minutes to change.
            typed={
              t.subs == null
                ? {
                    what: `Minutes for ${t.grid != null ? `each panel of ${target}` : plainly(t.id)}`,
                    value: Math.round((t.each ?? t.asked ?? t.seconds) / 60),
                    least: Math.ceil((t.grid != null ? leastEach(t.grid) : LEAST_S) / 60),
                    most: MOST_S / 60,
                    read: minutes,
                    onSet: (all) => give(t.id, all * 60, n),
                  }
                : null
            }
          />
          <button className="quiet" onClick={() => remove(t.id)}>
            Remove
          </button>
          {t.grid != null && sight != null && (
            <button className="quiet" onClick={() => visit("mosaic", target)}>
              Change the panels
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The next row opens where that one was, with its own button under the same finger. For so long, in milliseconds, a tap
 * on it is the second half of a double one.
 */
const SOON_MS = 500;
let removed = -SOON_MS;
function remove(id: string) {
  if (performance.now() - removed >= SOON_MS && takeOff((w) => w.id === id)) removed = performance.now();
}

function Clear({ all }: { all: number }) {
  const { busy } = useDoing();
  // One target is picked again in a tap. Several, and how long each of them gets, are not, nor is a mosaic half done.
  const clear = () => {
    const lost = loss(listed(getNight()));
    if (all < 2 && lost == null) return void clearNight();
    ask({
      title: "Clear the list?",
      line: [all > 1 ? `${every(all, "target")} come off it.` : "", lost].filter(Boolean).join(" "),
      yes: "Clear it",
      no: "Keep it",
      go: () => clearNight(),
    });
  };
  return (
    <button disabled={busy != null} onClick={clear}>
      Clear the list
    </button>
  );
}
