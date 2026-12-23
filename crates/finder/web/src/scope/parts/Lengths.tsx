// How a photograph is asked for: how each of its photos is taken, and how long it goes on.
import type { Shot } from "../actions";
import { getNight, type Night } from "../console";
import { taking, warm } from "../guide";
import { Icon } from "../look/icons";
import { lengths, suggest, type Choice, type Length } from "../plan";
import { open, setUi, type Ui } from "../ui";
import { clock } from "../words";
import { hillOf, siteOf } from "./hill";

/** How long it can be photographed for, and for how long it would be if nobody changed that. */
export function lasting(n: Night, ui: Ui, t: Choice): { options: Length[]; picked: Length | undefined } {
  const site = siteOf(n.session?.site);
  const dawn = site != null ? hillOf(t, site, n.now)?.dark.light : undefined;
  const options = lengths(t, n.now, dawn ?? n.now);
  return { options, picked: suggest(options, ui.seconds) };
}
/** The same, as the console is asked for it. */
export const asked = ({ seconds, ends }: Length, ui: Ui): Shot => ({
  seconds: seconds ?? ends - getNight().now,
  keep: ui.keep,
});

export function Lengths({ of, picked }: { of: Length[]; picked: Length | undefined }) {
  if (of.length === 0) return null;
  return (
    <div className="choice lengths" role="group" aria-label="How long">
      {of.map((o) => (
        <button key={o.label} aria-pressed={o === picked} onClick={() => setUi({ seconds: o.seconds })}>
          {o.label}
          <small>{clock(o.ends)}</small>
        </button>
      ))}
    </div>
  );
}

/** How the camera is set, and the way to change it. */
export function EachPhoto({ n }: { n: Night }) {
  const { exposure_ms, gain } = n.imaging?.settings ?? {};
  const set = taking(n);
  return (
    // Nothing can be changed about it while darks or flats are taken.
    <button disabled={set != null} onClick={() => open("camera")}>
      Each photo
      <span>
        {exposure_ms != null
          ? // Opened in the middle of flats, the page only knows how long those are.
            [
              !(set?.kind === "flat" && set.exposure_ms === exposure_ms) && `${exposure_ms / 1000} s`,
              gain != null && `gain ${gain}`,
              warm(n) && "not cooled",
            ]
              .filter(Boolean)
              .join(", ")
          : "Camera settings"}
      </span>
      {set == null && <Icon name="next" />}
    </button>
  );
}
