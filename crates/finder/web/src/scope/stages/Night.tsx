// Several targets in one night, so that nobody has to stay up for the next one. The page shares
// the night out, the console says what will come of it, and one button starts it.
import { useEffect } from "react";
import type { PlanRequestItem } from "../../api";
import {
  act,
  agreed,
  arrange,
  ask,
  clearNight,
  guarded,
  listed,
  relist,
  restAtEnd,
  startNight,
  useDoing,
} from "../actions";
import type { Night } from "../console";
import { focused } from "../guide";
import type { Slots } from "../look/Frame";
import { flat } from "../look/edge";
import { Icon } from "../look/icons";
import { printOf } from "../parts/album";
import { Portrait, Thumb } from "../parts/Chart";
import { stretch } from "../parts/hill";
import { Pick, Step } from "../parts/Pick";
import { skyline, SkylineMarks, type Piece } from "../parts/skyline";
import { visit } from "../place";
import {
  asking,
  between,
  counted,
  expected,
  lasting,
  mosaicsOf,
  nightView,
  pieceOf,
  share,
  stepped,
  sunk,
  tooLate,
  type Turn,
  type Want,
  type Wanted,
} from "../several";
import type { Sight } from "../sky/sights";
import { tonight } from "../sky/tonight";
import { setUi, type Ui } from "../ui";
import { count, span } from "../words";
import { chooseSlots, EachPhoto, highest, meet, sightOf, terms } from "./Choose";

/** The console sends a GoTo only this much above the lowest height it allows, in degrees. */
const MARGIN = 1;

/** Where a target on the list is. A piece of a mosaic is about where the mosaic is. */
function find(id: string, n: Night): Sight | null {
  const whole = n.plan?.mosaics?.find((m) => pieceOf(m, id));
  return sightOf(whole?.name ?? id, n.now);
}

/** When each of them can be photographed tonight. */
function windows(list: Wanted[], n: Night, at: NonNullable<ReturnType<typeof terms>>, from: number): Want[] {
  const end = at.night!.dawn;
  return list.map((w) => {
    const sight = find(w.id, n);
    // Not known here, it is taken to be up: the console knows better, and says so.
    if (sight == null) return { ...w, from, until: end };
    const it = tonight([sight], { ...at, minAlt: at.minAlt + MARGIN })[0];
    if (it == null) return { ...w, from: end, until: end };
    return { ...w, from: Math.max(from, it.from ?? from), until: Math.min(end, it.until ?? end) };
  });
}

export function nightSlots(n: Night, ui: Ui): Slots {
  const at = terms(n);
  const list = listed(n);
  // Nothing on it, or nowhere to see it from: the list of targets is where to begin.
  if (at?.night == null || list.length === 0) return chooseSlots(n, ui, { stage: "add", target: null });
  const plan = n.plan?.state === "ready" ? n.plan : null;
  const sunset = n.now < at.night.set ? at.night.set : null;
  const from = sunset ?? n.now;
  const wants = windows(list, n, at, from);
  const turns = share(wants, from);
  const items = [...asking(turns, ui.keep), ...mosaicsOf(plan, list, ui.keep)];
  // What the console expects is what will happen. By day it counts from this minute, and the page's own sums stand in.
  const shown = plan != null && sunset == null && agreed(items) ? expected(plan) : turns;
  const picked = shown.find((t) => t.id === ui.picked) ?? shown[0]!;
  const sight = find(picked.id, n);
  const hours = stretch(at.night, n.now);
  const pieces = shown
    .filter((t) => t.start != null)
    .map((t): Piece => ({ id: t.id, from: t.start!, to: t.end!, at: find(t.id, n) }));
  const edge = pieces.length > 0 ? skyline(pieces, at.site, hours) : flat;
  const away = plan?.rest_at_end ?? true;
  const keeps = items.some((i) => i.keep_subs);
  const names = counted(shown, plan);
  const low = sunk(wants, from);
  const late = sunset == null && tooLate(from, at.night.dawn);
  const view = nightView(shown, { away, sunset, disk: plan?.disk, keeps, sharp: focused(n), late, low, names });
  const start = () => guarded("Start the night", () => void startNight(items));
  const print = printOf(picked.id);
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
    picture: (box) => (sight != null ? <Portrait sight={sight} box={box} floor={highest(edge, box)} /> : null),
    caption: (
      <span>{sight == null ? "" : `${picked.id}. ${print != null ? "Your last photo of it" : "Star chart"}`}</span>
    ),
    edge,
    marks: (box) => <SkylineMarks box={box} span={hours} pieces={pieces} edge={edge} picked={picked.id} now={n.now} />,
    work: (
      <>
        {ui.several != null && <Telling items={items} />}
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
              <Rest away={away} off={plan == null} />
            </li>
            <li>
              <EachPhoto n={n} />
            </li>
            <li>
              <Clear all={names.length} />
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
  const sight = find(t.id, n);
  useEffect(() => {
    if (sight == null) meet(t.id);
  }, [sight == null, t.id]);
  const named = sight != null && !t.piece && sight.name !== "" && sight.name !== t.id;
  const until = want?.until ?? 0;
  const [less, more] = [stepped(t, false, until), stepped(t, true, until)];
  const now =
    t.subs != null
      ? count(t.subs, "photo")
      : t.asked != null
        ? span(t.asked)
        : until < dawn
          ? "Until it's low"
          : "Until dawn";
  return (
    <div className="turn" data-on={here || undefined}>
      <button className="row" aria-current={here || undefined} onClick={() => setUi({ picked: t.id })}>
        {sight != null ? <Thumb sight={sight} size={52} /> : <span className="thumb" />}
        <b>{named ? sight.name : t.id}</b>
        <i>{named ? t.id : ""}</i>
        <span className="when">
          {t.start != null
            ? `${between(t.start, t.end!)}, ${lasting(t)}`
            : low
              ? "Too low tonight"
              : "No time left for it"}
        </span>
      </button>
      {here && !t.piece && (
        <div className="tune">
          <Step
            now={now}
            less={`Less time for ${t.id}`}
            more={`More time for ${t.id}`}
            onLess={less === undefined ? null : () => give(t.id, less, n)}
            onMore={more === undefined ? null : () => give(t.id, more, n)}
          />
          <button
            className="quiet"
            onClick={() => {
              const rest = listed(n).filter((w) => w.id !== t.id);
              if (rest.length > 0) relist(rest);
              else void clearNight();
            }}
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

/** Where the telescope is left in the morning. */
function Rest({ away, off }: { away: boolean; off: boolean }) {
  const { busy } = useDoing();
  return (
    <div className="setting">
      At the end
      <Pick
        label="At the end"
        of={[
          ["away", "Put it away"],
          ["stay", "Leave it"],
        ]}
        now={away ? "away" : "stay"}
        off={off || busy != null}
        onPick={(v) => void restAtEnd(v === "away")}
      />
    </div>
  );
}

function Clear({ all }: { all: number }) {
  const { busy } = useDoing();
  // One target is picked again in a tap. Several, and how long each of them gets, are not.
  const clear = () =>
    all < 2
      ? void clearNight()
      : ask({
          title: "Clear the list?",
          line: `All ${all} targets come off it.`,
          yes: "Clear it",
          no: "Keep it",
          go: () => clearNight(),
        });
  return (
    <button disabled={busy != null} onClick={clear}>
      Clear the list
    </button>
  );
}
