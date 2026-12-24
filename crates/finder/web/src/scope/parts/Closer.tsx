// The photograph up close, over the whole screen: drag to move it, pinch or double-tap to go in.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from "react";
import { halt } from "../actions";
import { useNight, type Night } from "../console";
import { pictureOf } from "../done";
import { itself } from "../framing";
import { justEnded, planning, runName, running, shootView, stirring } from "../guide";
import { useGround } from "../look/ground";
import { across, Photo } from "../look/Photo";
import { SIGHTS } from "../sky/sights";
import { getUi, open, setUi, useUi, type Ui } from "../ui";
import { capital, count, span, whenKept } from "../words";
import { printOf } from "./album";
import { getShots, shotOf, takenBy, useShots, type Shot } from "./shots";

/** What people call a target, and its number: "Orion Nebula, M42". */
export function named(id: string): string {
  const name = SIGHTS.find((s) => s.id === id)?.name;
  return name ? `${name}, ${id}` : capital(id);
}

/** Said after what the window's picture is of, where a tap on it brings it up close. */
export const TAP = "Tap to look closer.";

/** Your own photo of a target: what the window says that has it, and what a tap there does. */
export function yours(id: string, now: number): { words: string; open: () => void } | null {
  const print = printOf(id);
  if (print == null) return null;
  return { words: `Taken ${whenKept(print.at, now)}. ${TAP}`, open: () => lookCloser(id, print.run) };
}

/** Bring a photograph up close. Of one from before their runs were noted down there is a small copy only. */
export function lookCloser(target: string, run?: string) {
  setUi({ shot: { target: itself(target), run } });
  // A whole hand on it is still one wish.
  if (getUi().over.at(-1) !== "picture") open("picture");
}

export function SavePicture({ url, name }: { url: string; name: string }) {
  return (
    <a className="quiet" href={url} download={`${name.replaceAll(/,? /g, "-")}.jpg`}>
      Save picture
    </a>
  );
}

/** The small copy of this very one, which is here at once. */
function smallOf({ target, run }: NonNullable<Ui["shot"]>) {
  const print = printOf(target);
  return print?.run === run ? print : null;
}

/** Where to have it from: the console, as long as it has this very one, then this phone, whole or only small. */
function from(n: Night, shot: Ui["shot"], here: ReadonlySet<string>): "console" | "phone" | "print" | null {
  if (shot == null) return null;
  const { run } = shot;
  if (run != null && takenBy(n)?.id === run && pictureOf(n.imaging?.stack) != null) return "console";
  if (run != null && here.has(run)) return "phone";
  return smallOf(shot) != null ? "print" : null;
}
/** Whether what was opened is still there to be shown: one that has only just begun may go before any of it is kept. */
export const canShow = (n: Night) => from(n, getUi().shot, getShots()) != null;

interface Shown {
  url: string;
  name: string;
  /** What it is of, from when if not from now, and how much is in it. */
  words: string[];
  /** Where it lies on the telescope's computer, once it does. */
  folder?: string;
  /** All that the camera got can be had as well, to finish it on a computer. */
  fits?: boolean;
}

const light = (photos: number, seconds: number) => `${count(photos, "photo")}, ${span(seconds)} of light.`;

/** The console's own, as it grows. */
function own(n: Night): Shown {
  const [run, stack] = [takenBy(n)!, n.imaging!.stack!];
  const [name, fits] = [named(runName(n, run)), stack.files?.fits != null];
  return {
    url: pictureOf(stack)!,
    name,
    words: [`${name}.`, light(stack.stacked, stack.exposure_s)],
    folder: fits ? run.folder : undefined,
    fits,
  };
}

/** One that this phone has kept. */
function kept({ target, at, photos, light: seconds, folder }: Shot, url: string, now: number): Shown {
  const name = named(target);
  return { url, name, words: [`${name}, from ${whenKept(at, now)}.`, light(photos, seconds)], folder };
}

/** The small copy of it, for as long as the whole one takes to come, or because it is `all` there is. */
function small(shot: NonNullable<Ui["shot"]>, now: number, all: boolean): Shown | null {
  const print = smallOf(shot);
  if (print == null) return null;
  const name = named(shot.target);
  const much = print.light != null ? light(print.photos, print.light) : `${count(print.photos, "photo")}.`;
  const words = [`${name}, from ${whenKept(print.at, now)}.`, much];
  return { url: print.url, name, words: all ? [...words, "Only this small copy is left."] : words };
}

function useShown(n: Night): Shown | null {
  const { shot } = useUi();
  const source = from(n, shot, useShots());
  const [whole, setWhole] = useState<{ shot: Shot; url: string } | null>(null);
  const run = source === "phone" ? shot!.run! : null;
  useEffect(() => {
    if (run == null) return;
    let url: string | undefined;
    let gone = false;
    void shotOf(run).then((found) => {
      if (found == null || gone) return;
      url = URL.createObjectURL(new Blob([found.jpeg], { type: "image/jpeg" }));
      setWhole({ shot: found, url });
    });
    return () => {
      gone = true;
      // Somebody may be saving it just now.
      if (url != null) setTimeout(() => URL.revokeObjectURL(url!), 60_000);
    };
  }, [run]);
  // What is on show stays until there is something to put in its place.
  const last = useRef<Shown | null>(null);
  if (source === "console") last.current = own(n);
  else if (whole != null) last.current = kept(whole.shot, whole.url, n.now);
  else if (source === "print" || (source != null && last.current == null))
    last.current = small(shot!, n.now, source === "print");
  return last.current;
}

/** What waits for somebody to see to it, or has broken this one off. Up close nothing else would say so. */
function trouble(n: Night, shot: Ui["shot"]): string[] {
  const { title, tone } = shootView(n);
  const [run, on] = [n.imaging?.run, running(n)];
  const its = run?.id === shot?.run;
  if (tone !== "warn" || (on == null && planning(n) == null && !(its && justEnded(n)))) return [];
  // Most titles leave out whose they are, and the picture is not of the next target.
  const whose = on != null && !its ? runName(n, on) : null;
  if (whose == null || title.includes(whose)) return [`${title}.`];
  return [`${whose}: ${title[0]!.toLowerCase()}${title.slice(1)}.`];
}

/** Nothing shows its colours in red light. This does while a finger rests on it, and for ten seconds at most. */
const COLOUR_MS = 10_000;
function Colour({ onHold }: { onHold: (on: boolean) => void }) {
  const late = useRef<number | undefined>(undefined);
  const off = () => {
    clearTimeout(late.current);
    onHold(false);
  };
  const on = () => {
    clearTimeout(late.current);
    onHold(true);
    late.current = window.setTimeout(off, COLOUR_MS);
  };
  // The telescope may move on while it is held, and then Stop takes its place.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => off, []);
  const key = (then: () => void) => (e: KeyboardEvent) => !e.repeat && [" ", "Enter"].includes(e.key) && then();
  return (
    <button
      className="quiet hold"
      onPointerDown={on}
      onPointerUp={off}
      onPointerLeave={off}
      onPointerCancel={off}
      onKeyDown={key(on)}
      onKeyUp={key(off)}
      onBlur={off}
      onContextMenu={(e) => e.preventDefault()}
    >
      Hold for colour
    </button>
  );
}

/** The whole of it can be seen with black around it, and its pixels large. */
const [LEAST, MOST] = [0.5, 6];

type Pair = [number, number];

/** How a picture of that size fills the screen: on its side where more of it is seen so. The `room` is along it and down it. */
function filling([w, h]: Pair, [wide, high]: Pair) {
  const turned = across({ w: wide, h: high }, w, h);
  const room: Pair = turned ? [high, wide] : [wide, high];
  return { turned, room, fit: Math.max(room[0] / w, room[1] / h) };
}

/** What lies on the picture is not the picture. */
const buttonAt = (on: EventTarget | null) => (on as Element | null)?.closest("button, a") ?? null;

/** How far in from there, and which spot of it is in the middle of the screen: shares of its sides, from its own middle. */
interface View {
  z: number;
  spot: Pair;
}

/** Somebody has made the whole page larger. Its buttons may lie beyond the edge of the screen then. */
const larger = () => (window.visualViewport?.scale ?? 1) > 1.01;

/** A phone is turned to see more of it. */
const turning = (then: () => void) => {
  const both = [window, window.visualViewport];
  for (const one of both) one?.addEventListener("resize", then);
  return () => both.forEach((one) => one?.removeEventListener("resize", then));
};

/** `hold`: where it has the keyboard. */
export function Closer({ hold, onClose }: { hold: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const n = useNight();
  const { shot } = useUi();
  const shown = useShown(n);
  const red = useGround() === "red";
  const [colour, setColour] = useState(false);
  // Over a slow link the small copy of it stands there until the whole one has come.
  const [first, setFirst] = useState(() => smallOf(shot!)?.url ?? null);
  useEffect(() => setFirst(null), []);
  const [view, setView] = useState<View>({ z: 1, spot: [0, 0] });
  const [size, setSize] = useState<Pair>([1, 1]);
  const fingers = useRef(new Map<number, Pair>());
  /** What the last one came down on. */
  const began = useRef<EventTarget | null>(null);
  /** The whole screen. Safari's own word for that is only what is seen of it, once the page has been made larger. */
  const screen = (): Pair => [hold.current?.clientWidth || innerWidth, hold.current?.clientHeight || innerHeight];
  useSyncExternalStore(turning, () => `${screen()} ${larger()}`);
  const [wide, high] = screen();
  const { turned, room, fit } = filling(size, [wide, high]);
  const long = (side: 0 | 1, z: number) => size[side] * fit * z;
  /** Never beyond its edge. */
  const inside = ({ z, spot }: View): View => {
    const clamp = (side: 0 | 1) => {
      const most = Math.max(0, 0.5 - room[side] / long(side, z) / 2);
      return Math.min(most, Math.max(-most, spot[side]));
    };
    return { z, spot: [clamp(0), clamp(1)] };
  };
  const at = inside(view);
  /** From the middle of the screen, along the picture and down it. */
  const along = ([x, y]: Pair): Pair => (turned ? [y - high / 2, wide / 2 - x] : [x - wide / 2, y - high / 2]);
  /** What lies under one point of the screen goes to another, and grows so many times. */
  const pull = (was: Pair, now: Pair, by = 1) =>
    // Two fingers are heard of one after the other, before anything is drawn.
    setView((last) => {
      const { z: before, spot } = inside(last);
      const z = Math.min(Math.max(LEAST, before * by), Math.max(4, MOST / fit));
      const [from, to] = [along(was), along(now)];
      const next = (side: 0 | 1) => spot[side] + from[side] / long(side, before) - to[side] / long(side, z);
      return inside({ z, spot: [next(0), next(1)] });
    });
  const drag = (e: PointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    // Two fingers that opened it in the window go on in here, though all they do is told there.
    if (was == null && (e.target as Element).closest?.(".touch") == null) return;
    const now: Pair = [e.clientX, e.clientY];
    fingers.current.set(e.pointerId, now);
    if (was == null) return;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other == null) return pull(was, now);
    const middle = (p: Pair): Pair => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
    const apart = (p: Pair) => Math.hypot(p[0] - other[0], p[1] - other[1]);
    if (apart(was) > 8) pull(middle(was), middle(now), apart(now) / apart(was));
  };
  const zoom = (by: number, e: { clientX: number; clientY: number }) =>
    pull([e.clientX, e.clientY], [e.clientX, e.clientY], by);
  const lift = (e: PointerEvent) => fingers.current.delete(e.pointerId);
  // Two fingers on a trackpad are told of as a wheel that turns with Ctrl held, and would make the whole page larger.
  const wheel = (e: WheelEvent) => {
    if (larger()) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 500)), e);
  };
  useEffect(() => {
    const till = new AbortController();
    const { signal } = till;
    addEventListener("wheel", wheel, { passive: false, signal });
    addEventListener("pointermove", drag, { signal });
    for (const end of ["pointerup", "pointercancel"] as const) addEventListener(end, lift, { signal });
    return () => till.abort();
  });
  return (
    <div
      className="closer"
      role="dialog"
      aria-modal="true"
      aria-label="The photo up close"
      tabIndex={-1}
      ref={hold}
      data-colour={colour || undefined}
      data-larger={larger() || undefined}
      onPointerDownCapture={(e) => void (began.current = e.target)}
      onClickCapture={(e) => {
        // Stop comes up by itself where "Save picture" was, and whoever was about to press that does not mean it.
        const was = began.current;
        began.current = null;
        if (e.detail === 0 || was == null || buttonAt(was) === buttonAt(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={(e) => {
        if (larger() || buttonAt(e.target) != null) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onDragStart={(e) => e.preventDefault()}
      onDoubleClick={(e) => !larger() && buttonAt(e.target) == null && zoom(at.z > 1.6 ? 1 / at.z : 2.4, e)}
    >
      {shown != null && (
        <Photo
          src={first ?? shown.url}
          alt={shown.name}
          onSize={(w, h) => setSize([w, h])}
          place={(w, h) => {
            const [wide, high] = screen();
            const { turned, fit } = filling([w, h], [wide, high]);
            const s = fit * at.z;
            const [x, y] = [-(0.5 + at.spot[0]) * w * s, -(0.5 + at.spot[1]) * h * s];
            const [left, top] = turned ? [-y, x] : [x, y];
            return { x: wide / 2 + left, y: high / 2 + top, s, turned };
          }}
        />
      )}
      <p className="plate">
        {[...(shown?.words ?? []), ...trouble(n, shot)].map((words, i) => (
          <span key={i}>{words} </span>
        ))}
      </p>
      <div className="bar">
        {shown?.folder != null && (
          <p>
            On the telescope's computer: <span>{shown.folder}</span>
          </p>
        )}
        <div>
          {stirring(n) ? (
            // A night's list goes on to its next target by itself, whoever is still looking at the last one.
            <button
              className="stop"
              aria-label="Stop the telescope"
              onClick={() => {
                onClose();
                void halt();
              }}
            >
              Stop
            </button>
          ) : (
            <>
              {shown != null && <SavePicture url={shown.url} name={shown.name} />}
              {shown?.fits && (
                <a className="quiet fits" href="/api/imaging/stack/stack.fits" download>
                  Save FITS
                </a>
              )}
              {red && <Colour onHold={setColour} />}
            </>
          )}
          <button className="quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
