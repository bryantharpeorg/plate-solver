// What comes over the page: a question before something is lost, the few settings a night
// needs, and the picture up close.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  act,
  also,
  dismiss,
  halt,
  keepPhotos,
  listed,
  record,
  recordFull,
  setCamera,
  toDarks,
  useDoing,
  yes,
  type Question,
} from "../actions";
import { useNight, type Night } from "../console";
import { darksNote } from "../darks";
import { camera, chill, located, stackOf, step, taking } from "../guide";
import { chooseGround, useGround, type Ground } from "../look/ground";
import { across } from "../look/Photo";
import { lay, usePlace, visit } from "../place";
import { fullSize, recording, recordingLines, recordingNews, recordingNote } from "../recording";
import { setUi, useUi, type Ui } from "../ui";
import { SavePicture, stackUrl } from "../stages/Shoot";
import { written } from "../words";
import { Pick, Step } from "./Pick";
import { canAsk, herePlease, savePlace, Site } from "./Site";

const close = () => setUi({ over: null });

/** Takes the keyboard for what lies on top, and gives it back to where it was. */
function useHold(shut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLElement | null>(null);
  // Escape shuts it wherever the keyboard is: a button that goes grey under a press lets go of it.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [shut]);
  // At once: the page behind lets go of the keyboard as soon as it is covered.
  useLayoutEffect(() => {
    before.current = document.activeElement as HTMLElement | null;
    ref.current?.focus();
  }, []);
  useEffect(() => () => before.current?.focus?.(), []);
  return ref;
}

function Veil({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useHold(onClose);
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="over" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        {children}
      </div>
    </div>
  );
}

function Ask({ question }: { question: Question }) {
  return (
    <Veil label={question.title} onClose={dismiss}>
      <h2>{question.title}</h2>
      <p>{question.line}</p>
      <div className="buttons">
        <button onClick={yes}>{question.yes}</button>
        {question.also != null && <button onClick={also}>{question.also.label}</button>}
        <button onClick={dismiss}>{question.no}</button>
      </div>
    </Veil>
  );
}

const LIGHT: readonly (readonly [Exclude<Ground, "red">, string])[] = [
  ["auto", "Auto"],
  ["light", "Light"],
  ["dark", "Dark"],
];

function Menu() {
  const n = useNight();
  const { recordingWas: was } = useUi();
  const ground = useGround();
  const eyepiece = !camera(n) && located(n);
  const site = n.session?.site;
  const [white, setWhite] = useState<Exclude<Ground, "red">>(ground === "red" ? "auto" : ground);
  const go = (then: () => void) => () => {
    close();
    then();
  };
  return (
    <Veil label="More" onClose={close}>
      <div className="settings">
        <div>
          Red light
          <Pick
            label="Red light"
            of={[
              ["off", "Off"],
              ["on", "On"],
            ]}
            now={ground === "red" ? "on" : "off"}
            onPick={(v) => chooseGround(v === "on" ? "red" : white)}
          />
        </div>
        {ground !== "red" && (
          <div>
            Screen
            <Pick
              label="Screen"
              of={LIGHT}
              now={white}
              onPick={(v) => {
                setWhite(v);
                chooseGround(v);
              }}
            />
          </div>
        )}
        {eyepiece && (
          <button onClick={go(() => visit("align"))}>
            Line up the eyepiece <small>If the finder moved</small>
          </button>
        )}
        {step(n, "improve_goto") !== undefined && located(n) && (
          <button onClick={go(() => void act("align.swing"))}>
            Sharpen GoTo{" "}
            <small>
              {step(n, "improve_goto")?.state === "done" ? "Done tonight" : "Swings across the sky, about a minute"}
            </small>
          </button>
        )}
        <button onClick={go(() => void act("finder.start"))}>
          Focus the finder camera <small>If it can't match stars</small>
        </button>
        {camera(n) && taking(n) == null && (
          <button onClick={() => setUi({ over: "camera" })}>
            Camera <small>Photo length, gain, cooling</small>
          </button>
        )}
        {camera(n) && (
          <button onClick={go(toDarks)}>
            Darks and flats <small>Take out specks and dark corners</small>
          </button>
        )}
        {site != null && (
          <button
            onClick={() =>
              setUi({
                over: "place",
                site: { lat: written(site.lat_deg, "NS", 4), lon: written(site.lon_deg, "EW", 4) },
              })
            }
          >
            Place{" "}
            <small>
              {written(site.lat_deg, "NS", 1)}, {written(site.lon_deg, "EW", 1)}
            </small>
          </button>
        )}
        {n.session?.node != null && (
          <button onClick={() => setUi({ over: "recording" })}>
            Recording <small>{recordingNote(n, was)}</small>
          </button>
        )}
        <a href="/">
          All the controls <small>A picture's stretch and colours</small>
        </a>
        <button className="halt" onClick={go(() => void halt())}>
          Stop the telescope <small>Both motors</small>
        </button>
      </div>
    </Veil>
  );
}

/** Where the telescope stands, to put right what was mistyped, or after a drive to a darker sky. */
function Place() {
  const { site } = useUi();
  const { busy, refusal } = useDoing();
  return (
    <Veil label="Place" onClose={close}>
      <h2>Where are you observing from?</h2>
      <Site site={site} onSave={savePlace} />
      {refusal != null && (
        <p className="refused" role="alert">
          {refusal}
        </p>
      )}
      <div className="buttons">
        <button disabled={busy != null} onClick={savePlace}>
          Save this place
        </button>
        {canAsk() && (
          <button disabled={busy != null} onClick={herePlease}>
            Use my location
          </button>
        )}
        <button onClick={close}>Cancel</button>
      </div>
    </Veil>
  );
}

const SECONDS = [1, 2, 3, 5, 8, 10, 12.5, 15, 20, 25, 30, 45, 60];

function Camera() {
  const n = useNight();
  const { busy, refusal } = useDoing();
  const { keep, alike } = useUi();
  // On the page of tonight's list it is about the targets on that, which may have been put there with a word of their own.
  const list = usePlace().stage === "night" ? listed(n) : [];
  const every = list.length > 0 ? list.every((w) => w.keep ?? keep) : keep;
  const s = n.imaging?.settings;
  const info = n.imaging?.camera;
  const longest = n.session?.track?.readout?.longest_exposure_s;
  const note = n.imaging != null ? darksNote(n.imaging, alike) : undefined;
  if (s == null) return null;
  const at = s.exposure_ms / 1000;
  const fits = SECONDS.filter(
    (v) => info == null || (v * 1000 >= info.exposure_ms.min && v * 1000 <= info.exposure_ms.max),
  );
  const less = fits.filter((v) => v < at - 0.01).at(-1);
  const more = fits.find((v) => v > at + 0.01);
  const cold = s.set_temp_c ?? -10;
  const off = busy != null;
  return (
    <Veil label="Camera" onClose={close}>
      <div className="settings">
        <div>
          Each photo
          <Step
            now={`${at} s`}
            less="Shorter"
            more="Longer"
            onLess={off || less == null ? null : () => void setCamera({ exposure_ms: less * 1000 })}
            onMore={off || more == null ? null : () => void setCamera({ exposure_ms: more * 1000 })}
            typed={
              off || info == null
                ? null
                : {
                    what: "Seconds for each photo",
                    value: at,
                    least: info.exposure_ms.min / 1000,
                    most: info.exposure_ms.max / 1000,
                    onSet: (seconds) => void setCamera({ exposure_ms: seconds * 1000 }),
                  }
            }
          />
        </div>
        {s.gain != null && info?.gain != null && (
          <div>
            Gain
            <Step
              now={`${s.gain}`}
              less="Less gain"
              more="More gain"
              onLess={
                off || s.gain <= info.gain.min
                  ? null
                  : () => void setCamera({ gain: Math.max(info.gain!.min, s.gain! - 10) })
              }
              onMore={
                off || s.gain >= info.gain.max
                  ? null
                  : () => void setCamera({ gain: Math.min(info.gain!.max, s.gain! + 10) })
              }
              typed={
                off
                  ? null
                  : {
                      what: "Gain",
                      value: s.gain,
                      least: info.gain.min,
                      most: info.gain.max,
                      onSet: (gain) => void setCamera({ gain: Math.round(gain) }),
                    }
              }
            />
          </div>
        )}
        {info?.cooler && (
          <div>
            Cooling
            <Pick
              label="Cooling"
              of={[
                ["off", "Off"],
                ["on", `${chill(n)} °C`],
              ]}
              now={s.cooler_on ? "on" : "off"}
              onPick={(v) => void setCamera(v === "on" ? { cooler_on: true, set_temp_c: cold } : { cooler_on: false })}
            />
          </div>
        )}
        <div>
          Keep every photo
          <Pick
            label="Keep every photo"
            of={[
              ["no", "No"],
              ["yes", "Yes"],
            ]}
            now={every ? "yes" : "no"}
            onPick={(v) => keepPhotos(v === "yes")}
          />
        </div>
      </div>
      {refusal != null ? (
        <p className="refused" role="alert">
          {refusal}
        </p>
      ) : (
        <>
          {typeof longest === "number" && at > longest * 1.02 && (
            <p>
              Stars at the edges start to smear past {longest < 10 ? longest.toFixed(1) : Math.round(longest)} s here,
              because the picture turns.
            </p>
          )}
          {note != null && <p>{note}</p>}
        </>
      )}
      <div className="buttons">
        <button onClick={close}>Done</button>
      </div>
    </Veil>
  );
}

/** What the finder camera sees, kept for testing at home. */
function Recording() {
  const n = useNight();
  const { busy, refusal } = useDoing();
  const on = recording(n);
  const full = fullSize(n);
  const { recordingWas: was } = useUi();
  // Whoever has read how it ended needs no line about it any more.
  const news = recordingNews(n, was)?.id;
  useEffect(() => {
    if (news != null) setUi({ recordingSeen: news });
  }, [news]);
  return (
    <Veil label="Recording" onClose={close}>
      <div className="settings">
        <div>
          Recording
          <Pick
            label="Recording"
            of={[
              ["off", "Off"],
              ["on", "On"],
            ]}
            now={on ? "on" : "off"}
            off={busy != null}
            onPick={(v) => (v === "on") !== on && void record(v === "on")}
          />
        </div>
        {on && (
          <div>
            Full-size pictures
            <button className="quiet" disabled={busy != null || !full.ready} onClick={() => void recordFull()}>
              {full.words}
            </button>
          </div>
        )}
      </div>
      {refusal != null ? (
        <p className="refused" role="alert">
          {refusal}
        </p>
      ) : (
        <>
          {recordingLines(n, was).map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {on && full.line != null && <p>{full.line}</p>}
        </>
      )}
      <div className="buttons">
        <button onClick={close}>Done</button>
      </div>
    </Veil>
  );
}

/** The photograph, full screen: drag to move it, pinch or double-tap to go in. */
function Closer({ url }: { url: string }) {
  const n = useNight();
  const ref = useHold(close);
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

/** What lies over the page right now. The camera's settings and the photograph can go while they are open. */
export function covering(n: Night, over: Ui["over"], question: Question | null): "question" | Ui["over"] {
  if (question != null) return "question";
  if (over === "camera" && (n.imaging?.settings == null || taking(n) != null)) return null;
  if (over === "picture" && stackUrl(n) == null) return null;
  return over;
}

export function Over() {
  const n = useNight();
  const { question } = useDoing();
  const { over } = useUi();
  const on = covering(n, over, question);
  const open = on != null;
  useEffect(
    () =>
      open
        ? lay(() => {
            dismiss();
            close();
          })
        : undefined,
    [open],
  );
  // What went while it was open does not come back by itself later.
  useEffect(() => {
    if (over != null && on == null) close();
  }, [over, on]);
  if (on === "question") return <Ask question={question!} />;
  if (on === "menu") return <Menu />;
  if (on === "camera") return <Camera />;
  if (on === "place") return <Place />;
  if (on === "recording") return <Recording />;
  if (on === "picture") return <Closer url={stackUrl(n)!} />;
  return null;
}
