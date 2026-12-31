// Darks and flats. A line that says what to do with the cover and the light, one button, and then a few minutes of waiting
// for the camera, with the edge as the time that takes.
import type { Night } from "../console";
import { course, darksView, pictured, sideOf, standing, type Pictured, type Side } from "../darks";
import { engaged, taking, uncovered } from "../guide";
import type { Slots } from "../look/Frame";
import { cover, Photo } from "../look/Photo";
import { FinderView, LiveSince } from "../parts/Finder";
import { Timeline } from "../parts/scale";
import { EachPhoto } from "../parts/Lengths";
import { getUi, setUi, type Ui } from "../ui";
import { clock } from "../words";

/** The camera's last photo, which stays until there is another. */
let photo: Pictured | null = null;

export function darksSlots(n: Night, ui: Ui): Slots {
  const v = n.imaging;
  const set = taking(n);
  const side = sideOf(n, ui.side);
  const at = course(n);
  photo = pictured(n, photo);
  // Flats that wait for their darks come first, and until they have them nothing else can be taken.
  const waits = uncovered(n) != null;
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
    view: darksView(n, side, ui),
    picture: (box) =>
      shot ? (
        <Photo
          src={photo!.src}
          alt="The camera's last photo"
          place={cover(box, { turn: true, over: getUi().upright })}
        />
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
        {/* A photograph that is under way has the camera, and it cannot be set. */}
        {side === "dark" && !engaged(n) && (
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
  return (
    <div className="choice foot" role="group" aria-label="Darks or flats">
      {(["dark", "flat"] as const).map((k) => (
        <button key={k} aria-pressed={k === side} onClick={() => setUi({ side: k })}>
          {k === "dark" ? "Darks" : "Flats"}
          <small>{standing(n, k)}</small>
        </button>
      ))}
    </div>
  );
}
