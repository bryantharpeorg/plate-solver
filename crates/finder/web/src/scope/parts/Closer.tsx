// The photograph up close, over the whole screen: drag to move it, pinch or double-tap to go in.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { halt } from "../actions";
import { useNight, type Night } from "../console";
import { runName, stackOf, stirring } from "../guide";
import { useGround } from "../look/ground";
import { across } from "../look/Photo";
import { SIGHTS } from "../sky/sights";
import { getUi, open, setUi, useUi, type Ui } from "../ui";
import { count, span, whenKept } from "../words";
import { printOf } from "./album";
import { getShots, shotOf, stackUrl, useShots, type Shot } from "./shots";

/** What people call a target, and its number: "Orion Nebula, M42". */
export function named(id: string): string {
  const name = SIGHTS.find((s) => s.id === id)?.name;
  return name ? `${name}, ${id}` : id;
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
  setUi({ shot: { target, run } });
  open("picture");
}

export function SavePicture({ url, name }: { url: string; name: string }) {
  return (
    <a className="quiet" href={url} download={`${name.replaceAll(/,? /g, "-")}.jpg`}>
      Save picture
    </a>
  );
}

/** Where to have it from: the console, as long as it has this very one, then this phone, whole or only small. */
function from(n: Night, shot: Ui["shot"], here: ReadonlySet<string>): "console" | "phone" | "print" | null {
  if (shot == null) return null;
  const { run, target } = shot;
  if (run != null && n.imaging?.run?.id === run && stackUrl(n) != null) return "console";
  if (run != null && here.has(run)) return "phone";
  const print = printOf(target);
  return print != null && print.run === run ? "print" : null;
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
  const [run, stack] = [n.imaging!.run!, stackOf(n)!];
  const [name, fits] = [named(runName(n, run)), stack.files?.fits != null];
  return {
    url: stackUrl(n)!,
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
function small(target: string, now: number, all: boolean): Shown | null {
  const print = printOf(target);
  if (print == null) return null;
  const name = named(target);
  const words = [`${name}, from ${whenKept(print.at, now)}.`, `${count(print.photos, "photo")}.`];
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
    last.current = small(shot!.target, n.now, source === "print");
  return last.current;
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

/** `hold`: where it has the keyboard. */
export function Closer({ hold, onClose }: { hold: Ref<HTMLDivElement>; onClose: () => void }) {
  const n = useNight();
  const shown = useShown(n);
  const red = useGround() === "red";
  const [colour, setColour] = useState(false);
  // How far in, from the picture as it fills the screen, whichever copy of it that is, and how far off the middle.
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const [size, setSize] = useState<[number, number]>([1, 1]);
  const fingers = useRef(new Map<number, [number, number]>());
  const turned = across({ w: innerWidth, h: innerHeight }, ...size);
  // As wide and as high as it lies on the screen.
  const [wide, high] = turned ? [size[1], size[0]] : size;
  const fit = Math.max(innerWidth / wide, innerHeight / high);
  const move = (next: { z: number; x: number; y: number }) => {
    const [w, h] = [(wide * fit * next.z) / 2, (high * fit * next.z) / 2];
    const slack = (half: number, room: number) => Math.max(0, half - room / 2);
    const clamp = (v: number, most: number) => Math.min(most, Math.max(-most, v));
    setView({ z: next.z, x: clamp(next.x, slack(w, innerWidth)), y: clamp(next.y, slack(h, innerHeight)) });
  };
  const zoom = (by: number, cx: number, cy: number) => {
    const z = Math.min(Math.max(LEAST, view.z * by), Math.max(4, MOST / fit));
    const [dx, dy] = [cx - innerWidth / 2, cy - innerHeight / 2];
    move({ z, x: dx - ((dx - view.x) * z) / view.z, y: dy - ((dy - view.y) * z) / view.z });
  };
  const drag = (e: PointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    if (was == null) return;
    const others = [...fingers.current].filter(([id]) => id !== e.pointerId);
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const other = others[0]?.[1];
    if (other == null) return move({ z: view.z, x: view.x + e.clientX - was[0], y: view.y + e.clientY - was[1] });
    const before = Math.hypot(was[0] - other[0], was[1] - other[1]);
    const after = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
    if (before > 8) zoom(after / before, (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
  };
  const lift = (e: PointerEvent) => fingers.current.delete(e.pointerId);
  return (
    <div
      className="closer"
      role="dialog"
      aria-modal="true"
      aria-label="The photo up close"
      tabIndex={-1}
      ref={hold}
      data-colour={colour || undefined}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button, a")) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onPointerMove={drag}
      onPointerUp={lift}
      onPointerCancel={lift}
      onDoubleClick={(e) => zoom(view.z > 1.6 ? 1 / view.z : 2.4, e.clientX, e.clientY)}
      onWheel={(e) => zoom(Math.exp(-e.deltaY / 500), e.clientX, e.clientY)}
    >
      {shown != null && (
        <img
          src={shown.url}
          alt={shown.name}
          draggable={false}
          onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
          style={{
            transform: `translate(${view.x}px, ${view.y}px)${turned ? " rotate(90deg)" : ""} scale(${fit * view.z}) translate(-50%, -50%)`,
            width: size[0],
            height: size[1],
          }}
        />
      )}
      <p className="plate">
        {shown?.words.map((words, i) => (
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
