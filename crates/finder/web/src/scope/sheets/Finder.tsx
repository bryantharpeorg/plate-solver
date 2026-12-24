// The finder camera, with what it sees above this: a cloud, a tree and dew on its lens are told apart by looking.
import { act, lineUpFinder, useDoing } from "../actions";
import { useNight } from "../console";
import { byHand, focusFell } from "../gear";
import { camera, focusing, located } from "../guide";
import { visit } from "../place";
import { recordingNote } from "../recording";
import { close, open, useUi } from "../ui";
import { Part, Row } from "./Part";

export function Finder() {
  const n = useNight();
  const { busy } = useDoing();
  const { recordingWas: was } = useUi();
  const own = byHand(n);
  return (
    <Part part="finder">
      {own.length > 0 && (
        <div>
          <span className="two">
            Set by hand <small>{own.map((o) => o.words).join(", ")}</small>
          </span>
          <button className="quiet" disabled={busy != null} onClick={() => void act("finder.auto")}>
            Automatic
          </button>
        </div>
      )}
      <Row
        name="Focus it"
        small={focusFell(n.finder)}
        off={busy != null || focusing(n, false) != null}
        onTap={() => {
          close();
          void act("finder.start");
        }}
      />
      {camera(n) && (
        <Row
          name="Line up the finder"
          small="With its screws, to where the camera looks"
          off={busy != null}
          onTap={() => void lineUpFinder()}
        />
      )}
      {!camera(n) && located(n) && (
        <Row
          name="Line up the eyepiece"
          small="If the finder moved"
          onTap={() => {
            close();
            visit("align");
          }}
        />
      )}
      {n.session?.node != null && <Row name="Record" small={recordingNote(n, was)} onTap={() => open("recording")} />}
    </Part>
  );
}
