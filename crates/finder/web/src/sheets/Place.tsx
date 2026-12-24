// Where the telescope stands, to put right what was mistyped, or after a drive to a darker sky. How low it goes belongs
// to the place, because that is what has the trees and the house.
import { planActive } from "../api";
import { useDoing } from "../actions";
import { useNight, type Night } from "../console";
import { follows } from "../gear";
import { planning } from "../guide";
import { underfoot } from "../position";
import { Step } from "../parts/Pick";
import { canAsk, herePlease, savePlace, Site } from "../parts/Site";
import { back, getUi, setUi, useUi } from "../ui";
import { Halt, Said } from "./Veil";

/** How low it goes where nobody has said otherwise, and what the console takes. */
const USUAL_DEG = 15;
const [LEAST_DEG, MOST_DEG] = [0, 80];
const STEP_DEG = 5;

/** Raised over what is followed, it would end that at once, and a photograph with it. */
function why(n: Night): string | null {
  if (planning(n) != null) return "Not higher while tonight's list is on.";
  // It may have let go of its target for a moment, and goes back to it.
  if (planActive(n.alone)) return `Not higher while it photographs ${underfoot(n.alone!.items[0]!.name)}.`;
  const target = follows(n);
  return target != null ? `Not higher while it follows ${target}.` : null;
}

export function Place() {
  const n = useNight();
  const { site } = useUi();
  const { busy } = useDoing();
  const now = n.session?.min_alt_deg ?? USUAL_DEG;
  const low = site.low ?? now;
  const kept = why(n);
  const most = kept != null ? now : MOST_DEG;
  const set = (deg: number) => setUi({ site: { ...getUi().site, low: Math.min(most, Math.max(LEAST_DEG, deg)) } });
  return (
    <>
      <h2>Where are you observing from?</h2>
      <Site site={site} onSave={savePlace} />
      <div className="settings">
        <div>
          <span className="two">Goes no lower than {kept != null && <small>{kept}</small>}</span>
          <Step
            now={`${low}°`}
            less="Lower"
            more="Higher"
            onLess={low <= LEAST_DEG ? null : () => set(low - STEP_DEG)}
            onMore={low >= most ? null : () => set(low + STEP_DEG)}
            typed={{ what: "Degrees above the horizon", value: low, least: LEAST_DEG, most, onSet: set }}
          />
        </div>
      </div>
      <Said />
      <div className="buttons">
        <button disabled={busy != null} onClick={savePlace}>
          Save this place
        </button>
        {canAsk() && (
          <button disabled={busy != null} onClick={herePlease}>
            Use my location
          </button>
        )}
        <Halt />
        <button onClick={back}>Cancel</button>
      </div>
    </>
  );
}
