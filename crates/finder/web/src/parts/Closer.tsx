// The photograph up close, over the whole screen: drag to move it, pinch or double-tap to go in.
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from "react";
import { halt } from "../actions";
import { useNight, type Night } from "../console";
import { pictureOf } from "../done";
import { itself } from "../framing";
import { justEnded, planning, runName, running, shootView, startView, stirring } from "../guide";
import type { Look } from "../look/clean";
import { Cleaned } from "../look/Cleaned";
import { useGround } from "../look/ground";
import { came, larger, onPull, type Pair, type Pull } from "../look/hand";
import { across } from "../look/Photo";
import { buttonAt, BUTTONS } from "../look/press";
import { drawnWith, type Picture, type Redraw } from "../look/redraw";
import { getUi, open, setUi, useUi, type Ui } from "../ui";
import { count, span, whenKept } from "../words";
import { printOf } from "./album";
import { CleanUp } from "./CleanUp";
import { set, turn, useLook } from "./looks";
import { finishedRun, little, named, nameOf, useRuns, type Finished } from "./runs";
import { copied, getShots, shotOf, takenBy, USUAL, useShots, type Shot } from "./shots";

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

/** `seen` gives the picture as it is on the screen. */
function SavePicture({ url, name, seen }: { url: string | null; name: string; seen: () => Picture | null }) {
  const file = `${name.replaceAll(/,? /g, "-")}.jpg`;
  const save = (e: MouseEvent) => {
    const canvas = seen();
    // The one that came can be had at its own address.
    if (canvas == null || !("toBlob" in canvas)) return;
    e.preventDefault();
    const keep = (jpeg: Blob | null) => {
      if (jpeg == null) return;
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(jpeg), download: file });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    };
    canvas.toBlob(keep, "image/jpeg", 0.92);
  };
  return (
    <a className="quiet" href={url ?? undefined} download={file} onClick={save}>
      Save picture
    </a>
  );
}

/** The small copy of this very one, which is here at once. */
function smallOf({ target, run }: NonNullable<Ui["shot"]>) {
  const print = printOf(target);
  return print?.run === run ? print : null;
}

/**
 * Where to have it from: the console's stack, as long as that is this very one, then where the finished ones are kept, on
 * this phone and on the telescope's computer, then only small.
 */
function from(n: Night, shot: Ui["shot"], here: ReadonlySet<string>): "console" | "kept" | "print" | null {
  if (shot == null) return null;
  const { run } = shot;
  if (run != null && takenBy(n)?.id === run && pictureOf(n.imaging?.stack) != null) return "console";
  if (run != null && (here.has(run) || finishedRun(run) != null)) return "kept";
  return smallOf(shot) != null ? "print" : null;
}
/** Whether what was opened is still there to be shown: one that has only just begun may go before any of it is kept. */
export const canShow = (n: Night) => from(n, getUi().shot, getShots()) != null;

interface Shown {
  url: string | null;
  /** By now the console gives out another one under that address. */
  past?: boolean;
  name: string;
  /** What it is of, from when if not from now, and how much is in it. */
  words: string[];
  /** Not only its small copy. That one looks already as it should, and only this can be drawn another way. */
  whole?: boolean;
  /** Where it lies on the telescope's computer, once it does, and whether every single photo does. */
  folder?: string;
  every?: boolean;
  /** Where all that the camera got can be had as well, to finish it on a computer. */
  fits?: string;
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
    whole: true,
    folder: fits ? run.folder : undefined,
    every: run.settings.keep_subs,
    fits: fits ? "/api/imaging/stack/stack.fits" : undefined,
  };
}

/** One that is kept, as it came. */
function kept(
  { target, name = named(target), at, photos, light: seconds, folder, every }: Shot,
  url: string,
  n: Night,
) {
  const words = [`${name}, from ${whenKept(at, n.now)}.`, light(photos, seconds)];
  const fits = n.online ? finishedRun(getUi().shot?.run)?.fits : undefined;
  return { url, name, words, whole: true, folder, every, fits };
}

/** The same of one that is still on its way from the telescope's computer. */
function coming(it: Finished, n: Night): Shown {
  const name = nameOf(n, it);
  const words = [`${name}, from ${whenKept(it.at, n.now)}.`, light(it.photos, it.light)];
  // It lies in the browser's own store already where it was on the list of them.
  return { url: little(it), past: true, name, words, folder: it.folder, every: it.every };
}

/** The small copy of it, for as long as the whole one takes to come, or because there is no other to be had. */
function small(shot: NonNullable<Ui["shot"]>, now: number, why?: string): Shown | null {
  const print = smallOf(shot);
  if (print == null) return null;
  const name = named(shot.target);
  const much = print.light != null ? light(print.photos, print.light) : `${count(print.photos, "photo")}.`;
  return { url: print.url, name, words: [`${name}, from ${whenKept(print.at, now)}.`, much, why ?? []].flat() };
}

/** The phone has it, and does not hand it out. */
function unread(shot: NonNullable<Ui["shot"]>, now: number): Shown {
  const name = named(shot.target);
  const words = [`${name}.`, "This phone can't read it right now."];
  return small(shot, now, "Only this small copy can be read right now.") ?? { url: null, name, words };
}

/** So long after the telescope's computer has not handed one out it is asked once more. */
const AGAIN_MS = 5000;

function useShown(n: Night): Shown | null {
  const { shot } = useUi();
  useRuns();
  const source = from(n, shot, useShots());
  const [whole, setWhole] = useState<{ shot: Shot; url: string } | null>(null);
  /** After a long sleep some phones hand nothing out, until the page is opened anew. */
  const [stuck, setStuck] = useState(false);
  const run = source === "kept" ? shot!.run! : null;
  const listed = finishedRun(run);
  const night = useEffectEvent(() => n);
  useEffect(() => {
    if (run == null) return;
    const urls: string[] = [];
    let [gone, late]: [boolean, number | undefined] = [false, undefined];
    const put = (found: Shot) => {
      const url = URL.createObjectURL(new Blob([found.jpeg], { type: "image/jpeg" }));
      drawnWith(url, found.stretch ?? USUAL);
      urls.push(url);
      setWhole({ shot: found, url });
    };
    const fetched = (it: Finished): Promise<void> =>
      copied(it, night()).then(
        (found) => void (gone || put(found)),
        () => {
          if (!gone) late = window.setTimeout(() => void fetched(it), AGAIN_MS);
        },
      );
    void (getShots().has(run) ? shotOf(run) : Promise.resolve(null)).then((found) => {
      if (gone) return;
      if (found != null) put(found);
      // This phone may have gone to sleep before the last photos came. The telescope's computer has them all.
      if (listed != null && (found == null || found.photos < listed.photos)) return void fetched(listed);
      if (found == null) setStuck(true);
    });
    return () => {
      gone = true;
      clearTimeout(late);
      // Somebody may be saving it just now.
      setTimeout(() => urls.forEach((url) => URL.revokeObjectURL(url)), 60_000);
    };
  }, [run, listed?.photos]);
  // What is on show stays until there is something to put in its place.
  const last = useRef<Shown | null>(null);
  if (source === "console") last.current = own(n);
  else if (whole != null) last.current = kept(whole.shot, whole.url, n);
  else if (source === "print") last.current = small(shot!, n.now, "Only this small copy is left.");
  else if (source === "kept" && stuck) last.current = unread(shot!, n.now);
  else if (source === "kept" && last.current != null) last.current = { ...last.current, past: true, fits: undefined };
  else if (source === "kept") last.current = small(shot!, n.now) ?? (listed != null ? coming(listed, n) : null);
  return last.current;
}

/** What waits for somebody to see to it, or has broken this one off. Up close nothing else would say so. */
function trouble(n: Night, shot: Ui["shot"]): string[] {
  if (!n.online) return [`${startView(n, false).title}.`];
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

/** So long after the last touch of a slider it is drawn as finely as it can be, and noted down. */
const REST_MS = 250;
/** How it is to look: as it was left the last time, and as a finger on a slider asks for just now. */
function useSet(target: string) {
  const left = useLook(target);
  const [now, setNow] = useState<Look | null>(null);
  const rest = useEffectEvent(() => {
    if (now != null) set(target, now);
    setNow(null);
  });
  useEffect(() => {
    if (now == null) return;
    const late = setTimeout(() => rest(), REST_MS);
    return () => clearTimeout(late);
  }, [now]);
  // Closed before that, it is noted down all the same.
  useEffect(() => () => rest(), []);
  const press = () => {
    rest();
    turn(target, left == null);
  };
  return { look: left && (now ?? left), moving: now != null, press, set: setNow };
}

/** The whole of it can be seen with black around it, and its pixels large. */
const [LEAST, MOST] = [0.5, 6];

/** How a picture of that size fills the screen: on its side where more of it is seen so. The `room` is along it and down it. */
function filling([w, h]: Pair, [wide, high]: Pair) {
  const turned = across({ w: wide, h: high }, w, h);
  const room: Pair = turned ? [high, wide] : [wide, high];
  return { turned, room, fit: Math.max(room[0] / w, room[1] / h) };
}

/** How far in from there, and which spot of it is in the middle of the screen: shares of its sides, from its own middle. */
interface View {
  z: number;
  spot: Pair;
}

/** Whether that is something to be pressed or set. */
const controlAt = (on: EventTarget) => buttonAt(on) != null || (on as Element).closest("label") != null;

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
  const { look, moving, ...to } = useSet(shot!.target);
  const it = useRef<Redraw | null>(null);
  /** Nothing before the whole one has come. */
  const [dark, setDark] = useState<number | null>(null);
  // Over a slow link the small copy of it stands there until the whole one has come.
  const [first, setFirst] = useState(() => smallOf(shot!)?.url ?? null);
  useEffect(() => setFirst(null), []);
  const [view, setView] = useState<View>({ z: 1, spot: [0, 0] });
  const [size, setSize] = useState<Pair>([1, 1]);
  /** What the last finger may be for: the button it came down on, or one of those it came down beside. */
  const meant = useRef<(string | null)[] | null>(null);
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
  const pull: Pull = (was, now, by = 1) =>
    // Two fingers are heard of one after the other, before anything is drawn.
    setView((last) => {
      const { z: before, spot } = inside(last);
      const z = Math.min(Math.max(LEAST, before * by), Math.max(4, MOST / fit));
      const [from, to] = [along(was), along(now)];
      const next = (side: 0 | 1) => spot[side] + from[side] / long(side, before) - to[side] / long(side, z);
      return inside({ z, spot: [next(0), next(1)] });
    });
  const zoom = (by: number, e: { clientX: number; clientY: number }) =>
    pull([e.clientX, e.clientY], [e.clientX, e.clientY], by);
  const pulled = useEffectEvent(pull);
  // Two fingers on a trackpad are told of as a wheel that turns with Ctrl held, and would make the whole page larger.
  const wheel = useEffectEvent((e: WheelEvent) => {
    if (larger()) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 500)), e);
  });
  useEffect(() => {
    const turned = (e: WheelEvent) => wheel(e);
    addEventListener("wheel", turned, { passive: false });
    return () => removeEventListener("wheel", turned);
  }, []);
  useEffect(() => onPull((was, now, by) => pulled(was, now, by)), []);
  /** As it is to look, and finely, although a finger may have left the slider only just now. */
  const seen = () => {
    it.current?.draw(look);
    return it.current?.shown() ?? null;
  };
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
      onPointerDownCapture={(e) => {
        const [on, bar] = [buttonAt(e.target), (e.target as Element).closest(".bar")];
        const near = on != null ? [on] : [...(bar?.querySelectorAll(BUTTONS) ?? [])];
        meant.current = near.map((button) => button.textContent);
      }}
      onClickCapture={(e) => {
        // Stop comes up by itself where "Save picture" was, and whoever was about to press that does not mean it.
        const [button, those] = [buttonAt(e.target), meant.current];
        meant.current = null;
        if (e.detail === 0 || button == null || those == null || those.includes(button.textContent)) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={(e) => {
        // What lies on the picture is not the picture.
        if (controlAt(e.target)) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        came(e);
      }}
      onDragStart={(e) => e.preventDefault()}
      onDoubleClick={(e) => !larger() && !controlAt(e.target) && zoom(at.z > 1.6 ? 1 / at.z : 2.4, e)}
    >
      {shown != null && (
        <Cleaned
          src={first ?? shown.url}
          alt={shown.name}
          look={look}
          rough={moving}
          onDrawn={(drawn) => {
            it.current = drawn;
            setDark(drawn.dark() ?? 0);
          }}
          onSize={(w, h) => setSize([w, h])}
          place={(w, h) => {
            const [wide, high] = screen();
            const { turned, fit } = filling([w, h], [wide, high]);
            const s = fit * at.z;
            const [x, y] = [-(0.5 + at.spot[0]) * w * s, -(0.5 + at.spot[1]) * h * s];
            const [left, top] = turned ? [-y, x] : [x, y];
            return { x: wide / 2 + left, y: high / 2 + top, s, turn: turned ? 90 : 0 };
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
            On the telescope's computer{shown.every && ", with every photo"}: <span>{shown.folder}</span>
          </p>
        )}
        {shown?.whole && <CleanUp look={look} dark={dark ?? 0} onPress={to.press} onSet={to.set} />}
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
              {shown?.url != null && (
                <SavePicture
                  url={shown.past || (look != null && dark == null) ? null : shown.url}
                  name={shown.name}
                  seen={seen}
                />
              )}
              {shown?.fits != null && (
                <a className="quiet fits" href={shown.fits} download>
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
