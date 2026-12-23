// Where the telescope stands, to put right what was mistyped, or after a drive to a darker sky.
import { useDoing } from "../actions";
import { canAsk, herePlease, savePlace, Site } from "../parts/Site";
import { close, useUi } from "../ui";
import { Said } from "./Veil";

export function Place() {
  const { site } = useUi();
  const { busy } = useDoing();
  return (
    <>
      <h2>Where are you observing from?</h2>
      <Site site={site} onSave={savePlace} />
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
        <button onClick={close}>Cancel</button>
      </div>
    </>
  );
}
