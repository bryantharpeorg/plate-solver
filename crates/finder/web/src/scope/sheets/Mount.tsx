// The mount: where it stands, how it finds its way, and what to do on a night when it doesn't.
import { act, useDoing } from "../actions";
import { useNight } from "../console";
import { byHandTonight, leaning, movable } from "../gear";
import { located, step } from "../guide";
import { open, setUi } from "../ui";
import { written } from "../words";
import { Part, Row } from "./Part";

export function Mount() {
  const n = useNight();
  const { busy } = useDoing();
  const site = n.session?.site;
  return (
    <Part part="mount">
      {byHandTonight(n, 0).map(({ deed, label }) => (
        <Row key={deed} name={label} small="Until a mount answers" off={busy != null} onTap={() => void act(deed)} />
      ))}
      {site != null && (
        <Row
          name="Place"
          small={`${written(site.lat_deg, "NS", 1)}, ${written(site.lon_deg, "EW", 1)}`}
          onTap={() => {
            const [lat, lon] = [written(site.lat_deg, "NS", 4), written(site.lon_deg, "EW", 4)];
            setUi({ site: { lat, lon, low: null } });
            open("place");
          }}
        />
      )}
      {step(n, "improve_goto") !== undefined && located(n) && (
        <Row name="Sharpen GoTo" small={leaning(n)} off={busy != null} onTap={() => void act("align.swing")} />
      )}
      {(movable(n) || busy === "mount.moved") && (
        <Row name="I moved the base" small="Or levelled it" off={busy != null} onTap={() => void act("mount.moved")} />
      )}
    </Part>
  );
}
