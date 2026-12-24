// At the eyepiece. What the finder sees with the eyepiece ringed on it, arrows to bring the
// thing to the middle, and what is worth seeing next without a long walk across the sky.
import { useEffect } from "react";
import type { NudgeDirection } from "../../api";
import { act, goTo, nudge, pushTo, putAwayArrows, useDoing } from "../actions";
import type { Night } from "../console";
import { keeps, letGoOf, lookView, namedView, spot, steerable } from "../eyepiece";
import { broken, goingTo, held, knownAs, pushOnly } from "../guide";
import type { Slots } from "../look/Frame";
import { Icon } from "../look/icons";
import { centred, EyeCaption, Eyepiece, Names } from "../parts/Eyepiece";
import { FinderView } from "../parts/Finder";
import { isUp, type Choice } from "../plan";
import { plainly, underfoot } from "../position";
import { separation } from "../sky/astro";
import { setUi, type Ui } from "../ui";
import { capital, degrees } from "../words";
import { bestTonight, sightOf } from "./Choose";

/** Go to something, or be told which way to push. */
const take = (n: Night, id: string) => void (pushOnly(n) ? pushTo(id) : goTo(id));

export function lookSlots(n: Night, ui: Ui): Slots {
  const thing = ui.named != null ? sightOf(ui.named, n.now) : null;
  const view = thing != null ? namedView(n, thing) : lookView(n, (id) => sightOf(id, n.now));
  const target = held(n);
  // Of a place without a name the title says all there is to say.
  const nameless = underfoot(knownAs(n, target)) === "this spot";
  const name = nameless ? "" : capital(plainly(knownAs(n, target)));
  // What it holds, held until just now or was on its way to is not always what was chosen last.
  const back = knownAs(n, letGoOf(n) ?? (broken(n) ? goingTo(n) : target));
  return {
    scene: "finder",
    turn: "you",
    // Three small buttons do not fit side by side.
    sheet: view.more.length > 1 ? "more" : undefined,
    bare: true,
    view,
    onMain: () => {
      if (thing != null) take(n, thing.id);
      else if (view.main!.deed === "track.back" || view.main!.deed === "move.again") void goTo(back);
      else void act(view.main!.deed);
    },
    picture: (box) => (
      <>
        <FinderView box={box} keep={centred(n, box)} />
        <Names n={n} box={box} keep={centred(n, box)} name={name} tapped={ui.named} />
      </>
    ),
    caption: <EyeCaption n={n} />,
    marks: (box) => <Eyepiece n={n} box={box} keep={centred(n, box)} name={name} tapped={ui.named} />,
    work: (
      <div className="beside">
        <Near n={n} tapped={ui.named} />
        {!pushOnly(n) && <Pad big={ui.big} ready={steerable(n)} />}
      </div>
    ),
    aside:
      thing != null ? (
        <button className="quiet" onClick={() => setUi({ named: null })}>
          {keeps(n) !== "" ? `Stay on ${keeps(n)}` : "Stay here"}
        </button>
      ) : view.steps ? (
        <button className="quiet" onClick={() => setUi({ big: !ui.big })}>
          {ui.big ? "Smaller steps" : "Bigger steps"}
        </button>
      ) : undefined,
  };
}

const WAYS: { way: NudgeDirection; turn: number }[] = [
  { way: "up", turn: -90 },
  { way: "left", turn: 180 },
  { way: "right", turn: 0 },
  { way: "down", turn: 90 },
];

/** The console moves it in step only while it holds something, so it is told to do that first. */
export function Pad({ big, ready }: { big: boolean; ready: boolean }) {
  const { nudge: waiting, doubt } = useDoing();
  // More can be asked for while the first is being made. A mount that has not confirmed a Stop is left alone.
  const open = doubt == null && (ready || waiting.length > 0);
  useEffect(() => putAwayArrows, []);
  return (
    <div className="pad" role="group" aria-label="Move the telescope a little">
      {WAYS.map(({ way, turn }) => (
        <button
          key={way}
          data-way={way}
          aria-label={`Move ${way}`}
          disabled={!open}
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
  const at = spot(n);
  if (at == null) return [];
  return (
    list
      .filter((t) => isUp(t, n.now) && t.look >= 1 && t.id !== at.id)
      .map((t) => ({ ...t, away: separation(at.ra, at.dec, t.ra, t.dec) }))
      // What is nearer than that is in the same view already.
      .filter((t) => t.away > 0.4 && t.away < 25)
      .sort((a, b) => a.away / (0.5 + a.look) - b.away / (0.5 + b.look))
      .slice(0, 3)
      .sort((a, b) => a.away - b.away)
  );
}

/** A finger that was meant for the arrows beside them lands on these, so a tap only asks, as one on the picture does. */
function Near({ n, tapped }: { n: Night; tapped: string | null }) {
  const { busy } = useDoing();
  const near = closeBy(n, bestTonight(n));
  if (near.length === 0) return <div />;
  return (
    <div className="near">
      <h2>Close by</h2>
      {near.map((t) => (
        <button
          key={t.id}
          disabled={busy != null}
          aria-pressed={t.id === tapped}
          onClick={() => setUi({ named: t.id === tapped ? null : t.id })}
        >
          <span>{t.name && t.name.length < 15 ? t.name : t.id}</span> <i>{degrees(t.away)}</i>
        </button>
      ))}
    </div>
  );
}
