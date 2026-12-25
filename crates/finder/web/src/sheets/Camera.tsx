// The camera: how it takes its photos, what is taken out of them, and what to say when something about it was changed.
import { act, fullPhotos, keepPhotos, listed, toDarks, useDoing, wholeSensor } from "../actions";
import { triesAgain } from "../alone";
import { useNight } from "../console";
import { haves } from "../darks";
import { engaged, taking } from "../guide";
import { each } from "../parts/Lengths";
import { Pick } from "../parts/Pick";
import { usePlace } from "../place";
import { close, open, useUi } from "../ui";
import { Part, Row } from "./Part";

export function Camera() {
  const n = useNight();
  const { busy } = useDoing();
  const { keep } = useUi();
  // On the page of tonight's list it is about the targets on that, which may have been put there with a word of their own.
  const list = usePlace().stage === "night" ? listed(n) : [];
  const every = list.length > 0 ? list.every((w) => w.keep ?? keep) : keep;
  const { camera: info, settings: s } = n.imaging ?? {};
  if (s == null || info == null) return <Part part="camera" />;
  const free = busy == null && !engaged(n);
  // A list that waits to try again has let go of the camera, and this can be what is in its way.
  const waits = busy == null && [n.plan, n.alone].some((plan) => plan != null && triesAgain(plan));
  const partly = s.roi.width < info.width || s.roi.height < info.height;
  return (
    <Part part="camera">
      <Row name="Each photo" small={each(n)} off={taking(n) != null} onTap={() => open("photo")} />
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
      {partly && (
        <div>
          Only a part of the sensor
          <button className="quiet" disabled={!free && !waits} onClick={wholeSensor}>
            Use all of it
          </button>
        </div>
      )}
      {s.binning > 1 && (
        <div>
          {s.binning === 2 ? "Photos at half size" : "Photos at a smaller size"}
          <button className="quiet" disabled={!free} onClick={fullPhotos}>
            Full size
          </button>
        </div>
      )}
      <Row
        name="Darks and flats"
        small={haves(n)}
        onTap={() => {
          close();
          toDarks();
        }}
      />
      <Row
        name="I changed the optics"
        small="A filter, a spacer, the focuser"
        off={busy != null}
        onTap={() => void act("optics.changed")}
      />
    </Part>
  );
}
