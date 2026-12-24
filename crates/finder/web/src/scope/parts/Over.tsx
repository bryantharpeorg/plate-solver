// What comes over the page: a question before something is lost, one of the sheets, or the picture up close.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { dismiss, useDoing } from "../actions";
import { useNight, type Night } from "../console";
import { silent } from "../gear";
import { camera, stackOf, taking } from "../guide";
import { across } from "../look/Photo";
import { lay } from "../place";
import { Address } from "../sheets/Address";
import { Ask } from "../sheets/Ask";
import { Camera } from "../sheets/Camera";
import { Computer } from "../sheets/Computer";
import { Finder } from "../sheets/Finder";
import { Menu } from "../sheets/Menu";
import { Mount } from "../sheets/Mount";
import { Photo } from "../sheets/Photo";
import { Place } from "../sheets/Place";
import { Recording } from "../sheets/Recording";
import { Sheet, useHold, Veil } from "../sheets/Veil";
import { SavePicture, stackUrl } from "../stages/Shoot";
import { back, close, setUi, useUi, type Lying } from "../ui";

/** `clear`: what the page's window shows meanwhile is part of it, so the page behind does not go dark. */
const SHEETS: Record<Exclude<Lying, "picture">, { label: string; Body: () => ReactNode; clear?: boolean }> = {
  menu: { label: "More", Body: Menu },
  computer: { label: "Telescope computer", Body: Computer },
  mount: { label: "Mount", Body: Mount },
  finder: { label: "Finder camera", Body: Finder, clear: true },
  camera: { label: "Camera", Body: Camera },
  address: { label: "The telescope's computer", Body: Address },
  place: { label: "Place", Body: Place },
  photo: { label: "Each photo", Body: Photo },
  recording: { label: "Recording", Body: Recording },
};

/** The photograph, full screen: drag to move it, pinch or double-tap to go in. */
function Closer({ url }: { url: string }) {
  const n = useNight();
  const ref = useHold(back);
  const [view, setView] = useState({ s: 0, x: 0, y: 0 });
  const [size, setSize] = useState<[number, number]>([1, 1]);
  const fingers = useRef(new Map<number, [number, number]>());
  const turned = across({ w: innerWidth, h: innerHeight }, ...size);
  // As wide and as high as it lies on the screen.
  const [wide, high] = turned ? [size[1], size[0]] : size;
  const fit = Math.max(innerWidth / wide, innerHeight / high);
  const s = view.s || fit;
  const hold = (next: { s: number; x: number; y: number }) => {
    const [w, h] = [(wide * next.s) / 2, (high * next.s) / 2];
    const slack = (half: number, room: number) => Math.max(0, half - room / 2);
    const clamp = (v: number, most: number) => Math.min(most, Math.max(-most, v));
    setView({ s: next.s, x: clamp(next.x, slack(w, innerWidth)), y: clamp(next.y, slack(h, innerHeight)) });
  };
  const zoom = (by: number, cx: number, cy: number) => {
    const to = Math.min(Math.max(fit * 0.5, s * by), 6);
    const [dx, dy] = [cx - innerWidth / 2, cy - innerHeight / 2];
    hold({ s: to, x: dx - ((dx - view.x) * to) / s, y: dy - ((dy - view.y) * to) / s });
  };
  const move = (e: PointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    if (was == null) return;
    const others = [...fingers.current].filter(([id]) => id !== e.pointerId);
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const other = others[0]?.[1];
    if (other == null) return hold({ s, x: view.x + e.clientX - was[0], y: view.y + e.clientY - was[1] });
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
      ref={ref}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button, a")) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onPointerMove={move}
      onPointerUp={lift}
      onPointerCancel={lift}
      onDoubleClick={(e) => zoom(s > fit * 1.6 ? fit / s : 2.4, e.clientX, e.clientY)}
      onWheel={(e) => zoom(Math.exp(-e.deltaY / 500), e.clientX, e.clientY)}
    >
      <img
        src={url}
        alt="The photo so far"
        draggable={false}
        onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
        style={{
          transform: `translate(${view.x}px, ${view.y}px)${turned ? " rotate(90deg)" : ""} scale(${s}) translate(-50%, -50%)`,
          width: size[0],
          height: size[1],
        }}
      />
      <div className="bar">
        <SavePicture n={n} />
        {stackOf(n)?.files?.fits != null && (
          <a className="quiet" href="/api/imaging/stack/stack.fits" download>
            Save FITS
          </a>
        )}
        <button className="quiet" onClick={close}>
          Close
        </button>
      </div>
    </div>
  );
}

/** What can go while it is open: the camera's settings, the photograph, a reason to ask for something. */
const GONE: Partial<Record<Lying, (n: Night) => boolean>> = {
  camera: (n) => !camera(n),
  photo: (n) => n.imaging?.settings == null || taking(n) != null,
  // It has answered after all, so it is where it was.
  address: (n) => !silent(n),
  picture: (n) => stackUrl(n) == null,
};
/** What lies over the page right now. What was opened from something that has gone goes with it. */
export function lying(n: Night, over: readonly Lying[]): readonly Lying[] {
  const gone = over.findIndex((what) => GONE[what]?.(n));
  return gone < 0 ? over : over.slice(0, gone);
}

/** One of the things that lie over the page. The phone's back button takes away just that one. */
function Lid({ off }: { off: () => void }) {
  useEffect(() => lay(off), [off]);
  return null;
}

export function Over() {
  const n = useNight();
  const { question } = useDoing();
  const { over } = useUi();
  const here = lying(n, over);
  // What went while it was open does not come back by itself later.
  useEffect(() => {
    if (here.length < over.length) setUi({ over: here });
  }, [over, here.length]);
  const top = here.at(-1);
  const sheet = top != null && top !== "picture" ? SHEETS[top] : null;
  return (
    <>
      {here.map((_, i) => (
        <Lid key={i} off={back} />
      ))}
      {question != null && <Lid off={dismiss} />}
      {question != null ? (
        <Veil onClose={dismiss}>
          <Sheet key="question" label={question.title} onBack={dismiss}>
            <Ask question={question} />
          </Sheet>
        </Veil>
      ) : sheet != null ? (
        <Veil clear={sheet.clear} onClose={close}>
          <Sheet key={top} label={sheet.label} onBack={back}>
            <sheet.Body />
          </Sheet>
        </Veil>
      ) : (
        top === "picture" && <Closer url={stackUrl(n)!} />
      )}
    </>
  );
}
