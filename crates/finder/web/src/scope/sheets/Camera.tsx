// How the camera takes its photos.
import { keepPhotos, listed, setCamera, useDoing } from "../actions";
import { useNight } from "../console";
import { darksNote } from "../darks";
import { chill } from "../guide";
import { Pick, Step } from "../parts/Pick";
import { usePlace } from "../place";
import { useUi } from "../ui";
import { Done, Said } from "./Veil";

const SECONDS = [1, 2, 3, 5, 8, 10, 12.5, 15, 20, 25, 30, 45, 60];

export function Camera() {
  const n = useNight();
  const { busy } = useDoing();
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
    <>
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
      <Said>
        {typeof longest === "number" && at > longest * 1.02 && (
          <p>
            Stars at the edges start to smear past {longest < 10 ? longest.toFixed(1) : Math.round(longest)} s here,
            because the picture turns.
          </p>
        )}
        {note != null && <p>{note}</p>}
      </Said>
      <Done />
    </>
  );
}
