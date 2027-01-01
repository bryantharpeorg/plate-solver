// Before a photograph: what the camera sees, all of it. A finger moves the picture to where it is to be, and the
// telescope follows once that is wanted. Whatever is said and offered here, everything keeps its place.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { act, glance, guarded, photograph, photographSpot } from "../actions";
import { drop, match, onShow } from "../aiming";
import { watchLive, type Night } from "../console";
import { exactly, framed, onPhoto, onScreen, SPOT, type Way } from "../framing";
import { calledHere, held, step, stirring, type Act } from "../guide";
import type { Slots } from "../look/Frame";
import { flat, tidy, type Box } from "../look/edge";
import { footOf, Photo, whole, type Place } from "../look/Photo";
import { buttonAt } from "../look/press";
import { Framed, frameOn, Portrait } from "../parts/Chart";
import { FinderView, LiveSince } from "../parts/Finder";
import { asked, atOnce, comes, EachPhoto, lasting, Lengths, tooLate } from "../parts/Lengths";
import { across } from "../parts/scale";
import { getPlace, usePlace, visit } from "../place";
import type { Choice } from "../plan";
import { getUi, setUi, type Ui } from "../ui";
import {
  aimView,
  bare,
  captionOf,
  coming,
  drags,
  loose,
  matchable,
  matching,
  onMoon,
  photoOn,
  spotOf,
  type Dragged,
  type Taken,
} from "../viewfinder";
import { asChoice, Corners, frameOf } from "./Choose";
import { choiceOf } from "./Shoot";

export function aimSlots(n: Night, ui: Ui, busy: string | null): Slots {
  const { dragged, shown } = ui;
  const target = held(n);
  const photo = photoOn(n, dragged);
  // Until its picture is here, the one before stays on show, or the chart.
  const loading = photo != null && shown?.src !== photo.src;
  const seen = loading ? shown : photo;
  const spot = bare(n);
  const choice = spot ? spotChoice(n) : choiceOf(n, target);
  // Without motors nothing is photographed, for however long, and nor is the Moon.
  const never = step(n, "first_solve")?.note === "Push-to only" || onMoon(n);
  const { options, picked } = choice != null && !never ? lasting(n, ui, choice) : { options: [], picked: undefined };
  const until = options.at(-1)?.ends;
  // It is of what is on show. Somebody elsewhere may have chosen something else since, and nobody here knows of it yet.
  const of = target != null ? exactly(target) : null;
  const late = choice != null && !never && options.length === 0 ? tooLate(n, choice) : null;
  const view = aimView(n, dragged, busy, { brief: atOnce(n, picked, of), late, loading });
  const press = (a: Act) => {
    // What was picked above the button is how long.
    if (picked == null || !shoots(a)) return void act(a.deed);
    const shot = asked(picked, ui);
    guarded(a.label, () => void (a.deed === "run.start" ? photograph(of, shot) : photographSpot(shot)));
  };
  // What comes when it is done. A hint makes way for that, and anything else that is said comes first. While the picture
  // is being brought to its middle there is no telling yet what will be photographed.
  const then =
    view.tone !== "busy" && shoots(view.main) ? comes(n, ui, picked, calledHere(n, target) || SPOT) : undefined;
  const chart = spot || choice == null ? null : choice;
  const frame = frameOf(n);
  const at = target != null ? framed(exactly(target)) : null;
  // The Moon goes by its place as well, and is beside nothing.
  const beside = at?.of != null ? at : null;
  return {
    scene: "aim",
    turn: "you",
    sheet: "aim",
    bare: true,
    loud: stirring(n),
    view: { ...view, more: [] },
    line:
      then == null ? undefined : view.hint || view.line == null ? (
        then
      ) : (
        <>
          {view.line} {then}
        </>
      ),
    onMain: view.main != null ? () => press(view.main!) : undefined,
    aside:
      view.more.length > 0
        ? view.more.map((a) => (
            <button
              key={a.deed}
              className="quiet"
              disabled={busy != null || (a.deed === "frame.look" && coming(n))}
              onClick={() => press(a)}
            >
              {a.label}
            </button>
          ))
        : undefined,
    picture: (box) => (
      <Through
        n={n}
        box={box}
        photo={photo}
        blank={seen == null}
        dragged={dragged}
        free={!loading && drags(n, photo, busy)}
      >
        {chart == null ? (
          <FinderView box={box} />
        ) : frame != null ? (
          <Framed chart sight={chart} box={box} floor={0} frame={frame} beside={beside} />
        ) : (
          <Portrait sight={chart} box={box} floor={0} round={footOf(box, flat)} />
        )}
      </Through>
    ),
    marks: (box) => (
      <>
        {seen == null && chart != null && frame != null && (
          <Corners box={box} at={frameOn(box, 0, frame, chart, true)} />
        )}
        <Rest box={box} now={n.now} until={until} ends={picked?.ends} />
      </>
    ),
    caption: <Caption n={n} photo={seen} chart={chart != null} beside={beside != null} />,
    work: (
      <>
        <ul className="rows">
          <li>
            <EachPhoto n={n} />
          </li>
        </ul>
        <Lengths of={options} picked={picked} />
      </>
    ),
  };
}

/** It begins a photograph. */
const shoots = (a: Act | undefined) => a?.deed === "run.start" || a?.deed === "frame.spot";

/** A place that has no name, as the night has it: until when it is up. */
function spotChoice(n: Night): Choice | null {
  const at = spotOf(n);
  if (at == null) return null;
  const size: [number, number] = [1, 1];
  const sight = { id: "", name: "", kind: "star" as const, ra: at.ra_deg, dec: at.dec_deg, size, pa: null, mag: null };
  return asChoice({ ...sight, look: 1, shoot: 1, note: "" }, n);
}

/** What fills the window, and since when. */
function Caption({ n, photo, chart, beside }: { n: Night; photo: Taken | null; chart: boolean; beside: boolean }) {
  const said = captionOf(n, photo);
  if (said != null) return <span>{said}</span>;
  if (!chart) return <LiveSince n={n} />;
  return <span>{frameOf(n) == null ? "Star chart" : `Camera frame${beside ? ", as you framed it" : ""}`}</span>;
}

/** The time that is left before it is too low, along the edge, and in yellow the part of it that was picked. */
function Rest({
  box,
  now,
  until,
  ends,
}: {
  box: Box;
  now: number;
  until?: number | undefined;
  ends?: number | undefined;
}) {
  // Beside the sheet the edge is the foot of the screen, and half of the line would be past it.
  const y = box.h - (box.beside ? 2 : 0);
  const x = until != null ? across(now, until, box) : null;
  return (
    <>
      <line className="base" x1={box.m} x2={box.w - box.m} y1={y} y2={y} />
      {x != null && ends != null && (
        <path className="plan" d={`M${tidy(x(now))} ${y}H${tidy(x(Math.min(ends, until!)))}`} />
      )}
    </>
  );
}

/** So far a finger has to go before it means to move the picture. */
const MEANT = 12;
/**
 * A photo that somebody else has taken is matched here once they have had so long to do it. If that comes to nothing it is
 * asked for again after as long.
 */
const THEIRS_MS = 2000;

interface Pull {
  /** Which finger it is. */
  id: number;
  photo: Taken;
  x: number;
  y: number;
  /** How far it was moved before this finger, and what to go back to if that is lost. */
  from: Way;
  before: Dragged | null;
  on: boolean;
}

/**
 * What the camera sees, under a finger. Until there is a photo of this place, what is inside stands in for it: the stars
 * that a photo would have, or the finder's picture.
 */
function Through({
  n,
  box,
  photo,
  blank,
  dragged,
  free,
  children,
}: {
  n: Night;
  box: Box;
  photo: Taken | null;
  /** None of its photos is here yet. */
  blank: boolean;
  dragged: Dragged | null;
  /** It goes with a finger just now. */
  free: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    onShow(true);
    return () => {
      onShow(false);
      setUi({ shown: null });
    };
  }, []);
  // A tap on the step asks for a photo, also where the page has got here before by itself.
  const opened = usePlace();
  useEffect(() => {
    if (opened.stage === "aim") glance();
  }, [opened]);
  // Which constellation a place without a name is in, only the finder's own report says.
  const nameless = bare(n);
  useEffect(() => (nameless ? watchLive() : undefined), [nameless]);

  const idle = n.aiming == null && n.imaging?.state === "ready" && !matching(n.imaging);
  const unmatched = idle && photo?.match === null && matchable(n.imaging, photo) ? photo.id : null;
  useEffect(() => {
    if (unmatched == null) return;
    const timer = setInterval(() => match(unmatched).catch(() => {}), THEIRS_MS);
    return () => clearInterval(timer);
  }, [unmatched]);

  const none = photo == null;
  useEffect(() => {
    if (none) setUi({ shown: null });
  }, [none]);

  const pull = useRef<Pull | null>(null);
  /** Where the picture is under the finger. Once that is up, it is kept with everything else that was touched. */
  const [at, setAt] = useState<Way | null>(null);
  const down = (e: PointerEvent<HTMLElement>) => {
    // Two fingers are no way to say where to: the picture goes back to where it was.
    if (!e.isPrimary) return end(false);
    // A press on a button that lies on the picture is not one on the picture.
    if (!free || photo == null || e.button !== 0 || buttonAt(e.target) != null) return;
    const from: Way = loose(dragged, photo) ? dragged.by : [0, 0];
    pull.current = { id: e.pointerId, photo, x: e.clientX, y: e.clientY, from, before: dragged, on: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const p = pull.current;
    if (p?.id !== e.pointerId) return;
    const way: Way = [e.clientX - p.x, e.clientY - p.y];
    if (p.on) return setAt(within(p.photo, p.from, onPhoto(way, lieOf(p.photo, box))));
    if (Math.hypot(...way) < MEANT) return;
    // From here on the picture goes along, and whatever the page was about to do with the telescope waits for this.
    Object.assign(p, { x: e.clientX, y: e.clientY, on: true });
    drop();
    if (getPlace().stage !== "aim") visit("aim");
    setUi({ dragged: { photo: p.photo, by: p.from } });
  };
  const up = (kept: boolean) => (e: PointerEvent<HTMLElement>) => {
    if (pull.current?.id === e.pointerId) end(kept);
  };
  const end = (kept: boolean) => {
    const p = pull.current;
    pull.current = null;
    if (p?.on !== true) return;
    setUi({ dragged: kept ? { photo: p.photo, by: at ?? p.from } : p.before });
    setAt(null);
  };

  const place: Place = (w, h, src) => {
    const lies = whole(box, getUi().upright)(w, h);
    if (dragged == null || src !== dragged.photo.src) return lies;
    const [right, foot] = onScreen(at ?? dragged.by, lieOf(dragged.photo, box));
    return { ...lies, x: lies.x + right, y: lies.y + foot };
  };
  return (
    <div
      className="through"
      data-free={free || undefined}
      data-held={at != null || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up(true)}
      onPointerCancel={up(false)}
    >
      {blank && children}
      {photo != null && (
        <Photo
          src={photo.src}
          alt="What the camera sees"
          place={place}
          round={footOf(box, flat)}
          onSize={(_w, _h, _img, src) => {
            if (src === photo.src) setUi({ shown: photo });
            // The telescope is there, and this is what it sees now.
            if (dragged?.sent != null && src !== dragged.photo.src) setUi({ dragged: null });
          }}
        />
      )}
    </div>
  );
}

/** How a photo lies in the window. */
const lieOf = ({ w, h }: Taken, box: Box) => {
  const over = getUi().upright;
  const { s, turn = 0 } = whole(box, over)(w, h);
  return { scale: s, turned: turn !== 0, over };
};

/** Only what is in the picture can come to its middle. */
const within = ({ w, h }: Taken, [right, foot]: Way, [x, y]: Way): Way => {
  const most = (v: number, size: number) => Math.min(size / 2, Math.max(-size / 2, v));
  return [most(right + x, w), most(foot + y, h)];
};
