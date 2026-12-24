// How each photo is taken, and nothing else: so low that the whole picture stays in sight over it, which is what shows
// whether a length is right.
import type { ImagingSettingsEdit } from "../../api";
import { setCamera, useDoing } from "../actions";
import { PLAIN_S, standsOn } from "../bare";
import { useNight } from "../console";
import { beside, cooledTo, eachLine, fixed, isHere, lengthKnown } from "../each";
import { asFramed } from "../framing";
import { chill } from "../gear";
import { Pick, Step } from "../parts/Pick";
import { usePlace } from "../place";
import { useUi } from "../ui";
import { figure, shutter, tied } from "../words";
import { Done, Said } from "./Veil";

/** The coldest a camera can be told to be, in degrees below zero. */
const COLDEST = 50;
/** Nobody cools a camera to anything above zero, so the minus goes without saying. Somebody may type it all the same. */
const below = (text: string) => {
  const degrees = figure(text);
  return degrees != null ? Math.abs(degrees) : null;
};

export function Each() {
  const n = useNight();
  const { busy, wish, note } = useDoing();
  const { alike, seconds, until: hour, framings } = useUi();
  const place = usePlace();
  const { settings, camera: info } = n.imaging ?? {};
  if (settings == null) return null;
  // What was just asked for is there at once, also while the camera is not done with its last photo.
  const s = { ...settings, ...wish };
  const at = s.exposure_ms / 1000;
  const cold = s.set_temp_c ?? -10;
  const { less, more } = beside(at, info);
  const until = fixed(n);
  const off = busy != null && wish == null;
  const as = place.target != null ? (asFramed(framings, place.target, n.now) ?? place.target) : null;
  const soon = (seconds ?? (hour ?? Infinity) - n.now) <= PLAIN_S && standsOn(n, as);
  const line = until ?? (wish != null ? note : eachLine(n, isHere(n, place), alike, soon));
  const set = (edit: ImagingSettingsEdit | null) => (off || edit == null ? null : () => void setCamera(edit));
  return (
    <>
      <div className="settings">
        {lengthKnown(n) && (
          <div>
            Each photo
            {until != null || info == null ? (
              <b>{shutter(at)}</b>
            ) : (
              <Step
                now={shutter(at)}
                less="Shorter"
                more="Longer"
                onLess={set(less != null ? { exposure_ms: less * 1000 } : null)}
                onMore={set(more != null ? { exposure_ms: more * 1000 } : null)}
                typed={
                  off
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
            )}
          </div>
        )}
        {s.gain != null && (
          <div>
            Gain
            {until != null || info?.gain == null ? (
              <b>{s.gain}</b>
            ) : (
              <Step
                now={`${s.gain}`}
                less="Less gain"
                more="More gain"
                onLess={set(s.gain > info.gain.min ? { gain: Math.max(info.gain.min, s.gain - 10) } : null)}
                onMore={set(s.gain < info.gain.max ? { gain: Math.min(info.gain.max, s.gain + 10) } : null)}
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
            )}
          </div>
        )}
        {info?.cooler && (
          <div>
            Cooling
            {until != null ? (
              <b>{cooledTo(n)}</b>
            ) : (
              <Pick
                label="Cooling"
                of={[
                  ["off", "Off"],
                  ["on", `${chill(n)} °C`],
                ]}
                now={s.cooler_on ? "on" : "off"}
                onPick={(v) =>
                  void setCamera(v === "on" ? { cooler_on: true, set_temp_c: cold } : { cooler_on: false })
                }
                off={off}
                typed={
                  s.cooler_on
                    ? {
                        what: "Degrees below zero",
                        value: Math.abs(cold),
                        least: 0,
                        most: COLDEST,
                        read: below,
                        onSet: (degrees) => void setCamera({ cooler_on: true, set_temp_c: -degrees }),
                      }
                    : null
                }
              />
            )}
          </div>
        )}
      </div>
      <div className="note">
        <Said>{line != null && <p>{tied(line)}</p>}</Said>
      </div>
      <Done />
    </>
  );
}
