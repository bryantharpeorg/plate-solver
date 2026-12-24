// How a photograph is asked for: how each of its photos is taken, and how long it goes on.
import { useRef, useState, type ReactNode } from "react";
import type { PlanShare } from "../../api";
import { listed, type Shot } from "../actions";
import { usually, wanted, type Then } from "../alone";
import { PLAIN_S, standsOn } from "../bare";
import { getNight, type Night } from "../console";
import { cooledTo, lengthKnown } from "../each";
import { warm } from "../gear";
import { LONGEST_S } from "../guide";
import { Icon } from "../look/icons";
import { LEAST_S } from "../mosaic";
import { isUp, lengths, suggest, type Choice, type Length } from "../plan";
import { nightOf } from "../sky/astro";
import { pale } from "../sky/tonight";
import { open, setUi, type Ui } from "../ui";
import { clock, hour, shutter } from "../words";
import { siteOf } from "./hill";
import { Field } from "./Pick";

/** How long it can be photographed for, and for how long it would be if nobody changed that. */
export function lasting(n: Night, ui: Ui, t: Choice): { options: Length[]; picked: Length | undefined } {
  const site = siteOf(n.session?.site);
  const night = site != null ? nightOf(site, n.now) : null;
  // With the dark as good as over there is no whole night left, but something bright still shows for a while.
  const late = night != null && pale(night, n.now + LEAST_S);
  const all = lengths(t, n.now, (late ? night.rise : night?.light) ?? n.now, ui.until);
  const options = late ? all.filter((o) => o.seconds != null) : all;
  return { options, picked: suggest(options, ui.seconds) };
}
/** The telescope is on it, and there is no time left to photograph it in: it sinks, or the Sun comes up. */
export const tooLate = (n: Night, t: Choice): "low" | "light" =>
  t.out || (t.until != null && isUp(t, n.now)) ? "low" : "light";
/** The same, as the console is asked for it. */
export function asked(length: Length, ui: Ui): Shot {
  const n = getNight();
  const { ends, full } = length;
  const seconds = length.seconds ?? ends - n.now;
  const shot = { seconds, keep: ui.keep };
  if (comesThen(n, ui, length) !== "away") return shot;
  const away: PlanShare =
    ends === full?.ends ? { until_set: true } : { duration_s: Math.min(LONGEST_S, Math.round(seconds)) };
  return { ...shot, away };
}

/** A few minutes of what the telescope is on already: they begin at once, without a look at the focus or at the aim. */
export const atOnce = (n: Night, picked: Length | undefined, target: string | null) =>
  picked != null && (picked.seconds ?? picked.ends - n.now) <= PLAIN_S && standsOn(n, target);

/**
 * What comes once its hour is there: the telescope puts itself away, or stays where it is. A photograph that goes on for
 * a while and has no hour ends there and then, and nobody asks. For the first of the two the console has to have it as
 * a list. It has only one, and as long as somebody still wants that this is a photograph, which a long cloud ends.
 */
function comesThen(n: Night, ui: Ui, picked: Length | undefined): Then | "cloud" | null {
  if (picked?.full == null || picked.ends - n.now <= PLAIN_S) return null;
  return listed(n).length > 0 || wanted(n.plan, n.now) ? "cloud" : (ui.then ?? usually(picked.ends));
}

/** The same in the line under the title, for a photograph of `name`. A tap on the last words of it changes them. */
export function comes(n: Night, ui: Ui, picked: Length | undefined, name: string): ReactNode {
  const then = comesThen(n, ui, picked);
  if (then == null) return undefined;
  if (then === "cloud") return "A long cloud ends it.";
  const [words, other] =
    then === "away" ? ["puts itself away", `stays on ${name}`] : [`stays on ${name}`, "puts itself away"];
  return (
    <>
      Then it{" "}
      <button
        className="exact"
        aria-label={`${words}. Change to: ${other}`}
        onClick={() => setUi({ then: then === "away" ? "stays" : "away" })}
      >
        {words}
      </button>
      .
    </>
  );
}

export function Lengths({ of, picked }: { of: Length[]; picked: Length | undefined }) {
  if (of.length === 0) return null;
  return (
    <div className="choice lengths" role="group" aria-label="How long">
      {of.map((o) =>
        o.full != null ? (
          <Hour key="hour" o={o} full={o.full} picked={o === picked} />
        ) : (
          <button key={o.label} aria-pressed={o === picked} onClick={() => setUi({ seconds: o.seconds, until: null })}>
            {o.label}
            <small>{clock(o.ends)}</small>
          </button>
        ),
      )}
    </div>
  );
}

/** The second tap of a double one, made in gloves, is not for the number pad. */
const TWICE_MS = 500;

/** The last of them is an hour. Once it is picked, a tap on it opens the number pad for another one. */
function Hour({ o, full, picked }: { o: Length; full: { label: string; ends: number }; picked: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const since = useRef(0);
  const shown = clock(o.ends).replace(/\s?[AP]M$/, "");
  if (!picked || text == null)
    return (
      <button
        aria-pressed={picked}
        aria-label={picked ? `${o.label} ${clock(o.ends)}. Type another hour` : undefined}
        onClick={() => {
          if (picked) return void (performance.now() - since.current > TWICE_MS && setText(shown));
          since.current = performance.now();
          setUi({ seconds: null });
        }}
      >
        {o.label}
        <small className={picked ? "exact" : undefined}>{clock(o.ends)}</small>
      </button>
    );
  const at = hour(text, getNight().now);
  // Whoever takes the hour away, or types one after it is low, wants as much as there is.
  const all = text.trim() === "" || (at != null && at >= full.ends);
  const end = (kept: boolean) => {
    setText(null);
    if (kept && text !== shown && (all || at != null)) setUi({ until: all ? null : at });
  };
  return (
    <label>
      {/* How it is read is said before it counts. */}
      {text === shown || all ? (text === shown ? o : full).label : at != null ? `Until ${clock(at)}` : "Until"}
      <Field what="Until what hour" text={text} onType={setText} onEnd={end} />
    </label>
  );
}

/** How the camera takes each photo: "5 s, gain 120, −10 °C". */
export function each(n: Night): string {
  const { exposure_ms, gain, cooler_on } = n.imaging?.settings ?? {};
  if (exposure_ms == null) return "Camera settings";
  const cold = cooler_on ? cooledTo(n) : warm(n) && "not cooled";
  return [lengthKnown(n) && shutter(exposure_ms / 1000), gain != null && `gain ${gain}`, cold]
    .filter(Boolean)
    .join(", ");
}

/** How the camera is set, and the way to change it. */
export function EachPhoto({ n }: { n: Night }) {
  return (
    <button onClick={() => open("photo")}>
      Each photo
      <span>{each(n)}</span>
      <Icon name="next" />
    </button>
  );
}
