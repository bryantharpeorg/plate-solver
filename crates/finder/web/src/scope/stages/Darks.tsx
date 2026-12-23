// Darks and flats. A line that says what to do with the cover and the light, one button, and then a few minutes of waiting
// for the camera, with the edge as the time that takes.
import type { Night } from "../console";
import { course, darkFor, darksView, flatFor, sideOf, standing, type Side } from "../darks";
import { focusing, taking } from "../guide";
import type { Slots } from "../look/Frame";
import { cover, Photo } from "../look/Photo";
import { FinderView, LiveSince } from "../parts/Finder";
import { Timeline } from "../parts/scale";
import { setUi, type Ui } from "../ui";
import { clock } from "../words";
import { EachPhoto } from "./Choose";

/** The camera's last photo. While it takes the next one the console has none to give, and this one stays. */
let photo: { src: string; purpose: string } | null = null;

export function darksSlots(n: Night, ui: Ui): Slots {
  const v = n.imaging;
  const set = taking(n);
  const side = sideOf(n, ui.side);
  const at = course(n);
  // Of the star that is being focused it has no picture to give, only the promise of one.
  if (v?.frame?.preview != null && focusing(n, false) == null)
    photo = { src: v.frame.preview, purpose: v.frame.purpose };
  // Flats that wait for their darks come first, and until they have them nothing else can be taken.
  const waits = v?.calibration?.set?.state === "needs_darks";
  const picks = set == null && !waits && v?.state === "ready";
  // On a dark it shows when light gets in. A flat comes out black, however bright it was: there the finder shows what
  // the telescope is pointed at.
  const theirs = waits || set?.state === "flat_darks";
  const shot = photo != null && (side === "dark" ? photo.purpose !== "flat" : theirs && photo.purpose === "dark");
  return {
    scene: shot ? "whole" : "finder",
    turn: set != null ? "scope" : "you",
    sheet: picks ? undefined : "low",
    bare: at == null,
    view: darksView(n, side, ui.before),
    picture: (box) =>
      shot ? (
        <Photo src={photo!.src} alt="The camera's last photo" place={cover(box, { turn: true })} />
      ) : (
        <FinderView box={box} />
      ),
    caption: shot ? <span>The camera's last photo</span> : <LiveSince n={n} />,
    marks:
      at != null
        ? (box) => <Timeline box={box} from={at.from} to={at.to} now={n.now} last={`Done ${clock(at.to)}`} />
        : undefined,
    work: picks && (
      <>
        {side === "dark" && (
          <ul className="rows">
            <li>
              <EachPhoto n={n} />
            </li>
          </ul>
        )}
        <Sides n={n} side={side} />
      </>
    ),
  };
}

function Sides({ n, side }: { n: Night; side: Side }) {
  const have = { dark: darkFor(n.imaging!), flat: flatFor(n.imaging!) };
  return (
    <div className="choice foot" role="group" aria-label="Darks or flats">
      {(["dark", "flat"] as const).map((k) => (
        <button key={k} aria-pressed={k === side} onClick={() => setUi({ side: k })}>
          {k === "dark" ? "Darks" : "Flats"}
          <small>{standing(have[k], n.now)}</small>
        </button>
      ))}
    </div>
  );
}
