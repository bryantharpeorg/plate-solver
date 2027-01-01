// The one screen. Every step of the night fills the same places: a picture, the edge under
// it, a line that says what is going on, what the step needs, and the one thing to do next.
// While the telescope moves that one thing is Stop. Because the places never move, a change
// of step is a change of content, not a new page.
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { act, cablesFree, halt, setsOff, useDoing } from "../actions";
import type { Stop, View } from "../guide";
import { visit } from "../place";
import { cut, flat, type Box, type Height } from "./edge";
import { came } from "./hand";
import { Dots, Mark } from "./icons";
import { notePresses, second } from "./twice";

export interface Slots {
  /** What the picture is of; when it changes the old one fades into the new. */
  scene: string;
  /** Whose turn it is. While the telescope works, its button is only a way out. */
  turn: "you" | "scope";
  /**
   * How much room the sheet takes: less than usual for a few words or a short list, more when something is wrong or it is
   * all list. `aim`: always the same, whatever is in it, since somebody has a finger on the picture above it. `under`: none
   * of its own, because something with a few words lies over it.
   */
  sheet?: "low" | "rows" | "pair" | "more" | "tall" | "list" | "aim" | "under";
  /** No scale is printed under the edge. */
  bare?: boolean;
  /** The telescope is moving: the button at the foot of the screen is Stop, and nothing else is. */
  loud?: boolean;
  view: View;
  /** What stands in for the view's own line, where something in it can be pressed. That one keeps its room. */
  line?: ReactNode;
  picture: (box: Box) => ReactNode;
  /** Brings the picture up close when it is tapped. The caption says so. */
  onPicture?: () => void;
  edge?: Height;
  marks?: (box: Box) => ReactNode;
  /** What the picture is. One that explains a mark on it has to know whether that is in sight. */
  caption?: ReactNode | ((box: Box) => ReactNode);
  work?: ReactNode;
  /** A small action of the step's own, first in the row of them. */
  aside?: ReactNode;
  /** A setting at the far end of that row. It stays while the telescope moves, when the actions go. */
  setting?: ReactNode;
  /** What the main button does when it is more than a plain deed. */
  onMain?: () => void;
  /** The main button is off: there is nothing to do with it yet. */
  off?: boolean;
  /** The sheet has come up over most of the picture, for a long list. */
  raised?: boolean;
  /** Only the picture is shown. What lies over the page has the words. */
  mute?: boolean;
}

/** How long a press may still be meant for the button that was there before: Stop, or the first of a double tap. */
const LATE_MS = 500;
/** Whoever is startled presses Stop more than once. What comes after it takes no press before they are done with that. */
const CALM_MS = 2000;

const STOP = "stop";

const PHONE: Box = { w: 390, h: 452, strip: 30, m: 18, wide: false, beside: false };
const BIG = "(min-width: 900px) and (min-height: 560px)";
const SIDEWAYS = "(orientation: landscape) and (max-height: 559px)";
const fits = (query: string) => typeof matchMedia === "function" && matchMedia(query).matches;

function useBox() {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState(PHONE);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el == null || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const wide = fits(BIG);
      setBox({
        w: el.clientWidth || PHONE.w,
        h: el.clientHeight || PHONE.h,
        strip: wide ? 44 : 30,
        m: wide ? 28 : 18,
        wide,
        beside: wide || fits(SIDEWAYS),
      });
    };
    read();
    // Drawn before this frame is shown, or for one frame everything in the window has the wrong size.
    const watch = new ResizeObserver(() => flushSync(read));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, box };
}

/**
 * The new picture, with the old one over it for as long as its fade takes. The change is made while
 * drawing, not after, so the old one is the very same element: built anew it would have no picture
 * yet to fade, and a star that was just found would be found once more.
 */
function Layers({ scene, onTap, children }: { scene: string; onTap?: () => void; children: ReactNode }) {
  const last = useRef(children);
  const [shown, setShown] = useState(scene);
  const [gone, setGone] = useState<{ scene: string; children: ReactNode } | null>(null);
  if (shown !== scene) {
    setShown(scene);
    setGone({ scene: shown, children: last.current });
  }
  useLayoutEffect(() => void (last.current = children));
  useEffect(() => {
    if (gone == null) return;
    const timer = setTimeout(() => setGone(null), 260);
    return () => clearTimeout(timer);
  }, [gone]);
  const layers = [
    <div key={scene} className="layer">
      {children}
      {onTap != null && (
        // Two fingers on it are meant to go in, and there they go on: see `Closer`.
        <button
          className="touch"
          aria-label="Look closer"
          onClick={onTap}
          onPointerDown={(e) => {
            came(e);
            if (!e.isPrimary) onTap();
          }}
        />
      )}
    </div>,
  ];
  if (gone != null && gone.scene !== scene)
    layers.push(
      <div key={gone.scene} className="layer" data-gone="">
        {gone.children}
      </div>,
    );
  return layers;
}

/** The line under the title. Whatever stands in for it, what is below stays where it is. */
function Line({ own, children }: { own: ReactNode; children: ReactNode }) {
  if (own == null) return children != null && <p>{children}</p>;
  return (
    <div className="in">
      <p aria-hidden="true">{children}</p>
      <p>{own}</p>
    </div>
  );
}

export function Frame({
  slots,
  road,
  here,
  clock,
  onMore,
  mark,
  banner,
  covered,
}: {
  slots: Slots;
  road: Stop[];
  here: Stop["id"];
  clock: string;
  onMore: () => void;
  /** Something about the telescope still is not as it should be: how bad it is, and what it is for somebody who cannot see it. */
  mark?: { state: "down" | "look"; words: string } | null;
  banner?: ReactNode;
  /** Something lies over the page and has the keyboard to itself. */
  covered?: boolean;
}) {
  const { ref, box } = useBox();
  const { busy, refusal, cable, note } = useDoing();
  const { view, edge = flat } = slots;
  const line = note ?? view.line;
  const strip = slots.bare ? (box.beside ? 0 : 12) : box.strip;
  // An order still waiting for the mount can be called off too, so Stop is there as soon as one is given.
  const loud = slots.loud === true || setsOff(busy);
  // While the telescope works by itself, the way out of it takes the button's place, quietly.
  const spare = view.main == null && slots.turn === "scope" ? view.more[0] : undefined;
  // A button that takes another's place is not ready for a moment. Stop always is. After Stop it looks it too.
  const button = loud ? STOP : `${here} ${slots.scene.split(" ")[0]} ${(view.main ?? spare)?.deed}`;
  const [seen, setSeen] = useState(button);
  /** When Stop was last pressed, or what has come in its place too soon after. */
  const pressed = useRef(-CALM_MS);
  const [again, press] = useReducer((n: number) => {
    pressed.current = performance.now();
    return n + 1;
  }, 0);
  useLayoutEffect(() => {
    if (seen === button) return;
    if (button === STOP) return setSeen(STOP);
    const calm = seen === STOP ? pressed.current + CALM_MS - performance.now() : 0;
    const timer = setTimeout(() => setSeen(button), Math.max(LATE_MS, calm));
    return () => clearTimeout(timer);
  }, [seen, button, again]);
  const late = !loud && seen !== button;
  useEffect(notePresses, []);
  const more = spare != null ? view.more.slice(1) : view.more;
  const untwist = refusal != null && cable;
  return (
    <div
      className="app"
      data-sheet={slots.sheet}
      data-bare={slots.bare || undefined}
      data-tone={view.tone}
      data-loud={loud || undefined}
      data-raised={slots.raised || undefined}
      data-mute={slots.mute || undefined}
      inert={covered}
    >
      <section className="window" ref={ref} aria-label="What the telescope sees">
        <Layers scene={slots.scene} onTap={slots.onPicture}>
          {slots.picture(box)}
        </Layers>
      </section>
      <svg className="marks" viewBox={`0 0 ${box.w} ${box.h + strip}`} aria-hidden="true">
        <g className="paper">
          {/* It goes over into the next one's shape, but not from another width: just opened, or turned, it is there at once. */}
          <path key={box === PHONE ? 0 : box.w} className="edge" d={cut(edge, box)} />
        </g>
        <g key={slots.scene} className="drawn">
          {slots.marks?.(box)}
        </g>
      </svg>
      <nav className="steps" aria-label="Tonight, step by step">
        <ol>
          {road.map((stop) => (
            <li key={stop.id} data-state={stop.state} data-here={stop.id === here ? "" : undefined}>
              <button
                aria-current={stop.id === here ? "step" : undefined}
                disabled={stop.idle}
                onClick={() => visit(stop.to)}
              >
                {stop.label}
              </button>
            </li>
          ))}
        </ol>
        <span className="clock">{clock}</span>
        <button className="dots" aria-label={mark != null ? `More. ${mark.words}` : "More"} onClick={onMore}>
          {mark != null && <Mark state={mark.state} />}
          <Dots />
        </button>
      </nav>
      <div className="plate">{typeof slots.caption === "function" ? slots.caption(box) : slots.caption}</div>
      <section className="sheet">
        {banner}
        <header className="say">
          <h1 className={view.quiet ? "sr" : undefined} aria-live="polite">
            {view.title}
            {view.tag != null && <i> {view.tag}</i>}
          </h1>
          {refusal != null ? (
            <p className="refused" role="alert">
              {refusal}
            </p>
          ) : (
            <Line own={note == null ? slots.line : undefined}>{line}</Line>
          )}
        </header>
        <div className="work">
          {slots.work}
          {(untwist || (!loud && (slots.aside != null || more.length > 0)) || slots.setting != null) && (
            <div className="others">
              {untwist && (
                <button className="quiet" disabled={busy != null} onClick={() => void cablesFree()}>
                  My cables are free
                </button>
              )}
              {!loud && slots.aside}
              {!loud &&
                more.map((a) => (
                  <button key={a.deed} className="quiet" disabled={busy != null} onClick={() => void act(a.deed)}>
                    {a.label}
                  </button>
                ))}
              {slots.setting}
            </div>
          )}
        </div>
        {loud ? (
          <footer className="act">
            <button
              className="stop"
              onClick={(e) => {
                if (second(e)) return;
                press();
                void halt();
              }}
              aria-label="Stop the telescope"
            >
              Stop
            </button>
          </footer>
        ) : (
          (view.main ?? spare) != null && (
            <footer className="act">
              <button
                className="go"
                data-quiet={view.main == null || view.mild || slots.off || slots.turn === "scope" || undefined}
                disabled={slots.off}
                data-late={late ? (seen === STOP ? "stop" : "") : undefined}
                aria-busy={busy != null || undefined}
                onClick={() => {
                  if (late) return press();
                  if (view.main != null && slots.onMain != null) slots.onMain();
                  else void act((view.main ?? spare)!.deed);
                }}
              >
                {(view.main ?? spare)!.label}
              </button>
            </footer>
          )
        )}
      </section>
    </div>
  );
}
