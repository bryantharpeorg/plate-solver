// Where the telescope's computer is, once that or its code has changed.
import { useDoing } from "../actions";
import { useNight } from "../console";
import { Home, saveHere } from "../parts/Home";
import { back, useUi } from "../ui";
import { Said } from "./Veil";

export function Address() {
  const { home } = useUi();
  const { busy } = useDoing();
  const known = useNight().session?.node?.token_set === true;
  return (
    <>
      <h2>Where is the telescope's computer?</h2>
      <Home home={home} known={known} onSave={saveHere} />
      <Said />
      <div className="buttons">
        <button disabled={busy != null} onClick={saveHere}>
          Connect
        </button>
        <button onClick={back}>Cancel</button>
      </div>
    </>
  );
}
