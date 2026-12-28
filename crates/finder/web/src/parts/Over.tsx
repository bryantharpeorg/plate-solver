// What comes over the page: a question before something is lost, one of the sheets, or the picture up close.
import { useEffect, type ReactNode } from "react";
import { dismiss, leftLining, useDoing } from "../actions";
import { useNight, type Night } from "../console";
import { dewBox } from "../dew";
import { silent } from "../gear";
import { camera } from "../guide";
import { lay } from "../place";
import { Address } from "../sheets/Address";
import { Ask } from "../sheets/Ask";
import { Camera } from "../sheets/Camera";
import { Computer } from "../sheets/Computer";
import { Dew } from "../sheets/Dew";
import { Each } from "../sheets/Each";
import { Finder } from "../sheets/Finder";
import { FinderLine } from "../sheets/FinderLine";
import { Menu } from "../sheets/Menu";
import { Mount } from "../sheets/Mount";
import { Photographs } from "../sheets/Photographs";
import { Place } from "../sheets/Place";
import { Recording } from "../sheets/Recording";
import { Sheet, useHold, Veil } from "../sheets/Veil";
import { back, close, setUi, useUi, type Lying } from "../ui";
import { canShow, Closer } from "./Closer";

/**
 * `clear`: what the page's window shows meanwhile is part of it, so the page behind does not go dark. `firm`: a press
 * beside it does nothing, because whoever has one hand on the telescope doesn't hold the phone still with the other.
 */
interface Kind {
  label: string;
  Body: () => ReactNode;
  clear?: boolean;
  firm?: boolean;
}
const SHEETS: Record<Exclude<Lying, "picture">, Kind> = {
  menu: { label: "More", Body: Menu },
  computer: { label: "Telescope computer", Body: Computer },
  mount: { label: "Mount", Body: Mount },
  finder: { label: "Finder camera", Body: Finder, clear: true },
  camera: { label: "Camera", Body: Camera },
  dew: { label: "Dew heaters", Body: Dew },
  address: { label: "The telescope's computer", Body: Address },
  photo: { label: "Each photo", Body: Each, clear: true },
  place: { label: "Place", Body: Place },
  recording: { label: "Recording", Body: Recording },
  photographs: { label: "Photographs", Body: Photographs },
  finderline: { label: "Line up the finder", Body: FinderLine, clear: true, firm: true },
};

/** The photograph, with the keyboard to itself. */
function Picture() {
  return <Closer hold={useHold(back)} onClose={back} />;
}

/** What can go while it is open: the camera's settings, the photograph, a reason to ask for something. */
const GONE: Partial<Record<Lying, (n: Night) => boolean>> = {
  camera: (n) => !camera(n),
  dew: (n) => dewBox(n) == null,
  photo: (n) => n.imaging?.settings == null,
  // It has answered after all, so it is where it was.
  address: (n) => !silent(n),
  finderline: (n) => !camera(n),
  picture: (n) => !canShow(n),
};
/** What lies over the page right now. What was opened from something that has gone goes with it. */
export function lying(n: Night, over: readonly Lying[]): readonly Lying[] {
  const gone = over.findIndex((what) => GONE[what]?.(n));
  return gone < 0 ? over : over.slice(0, gone);
}

/** One of the things that lie over the page. The phone's back button takes away just that one. */
function Lid({ off }: { off: () => void }) {
  useEffect(() => lay(off), [off]);
  return null;
}

export function Over() {
  const n = useNight();
  const { question } = useDoing();
  const { over } = useUi();
  const here = lying(n, over);
  // What went while it was open does not come back by itself later.
  useEffect(() => {
    if (here.length < over.length) setUi({ over: here });
  }, [over, here.length]);
  // Whichever way it goes, what was begun for it goes as well.
  const lining = here.includes("finderline");
  useEffect(() => (lining ? leftLining : undefined), [lining]);
  const top = here.at(-1);
  const sheet = top != null && top !== "picture" ? SHEETS[top] : null;
  return (
    <>
      {here.map((_, i) => (
        <Lid key={i} off={back} />
      ))}
      {question != null && <Lid off={dismiss} />}
      {question != null ? (
        <Veil onClose={dismiss}>
          <Sheet key="question" label={question.title} onBack={dismiss}>
            <Ask question={question} />
          </Sheet>
        </Veil>
      ) : sheet != null ? (
        <Veil clear={sheet.clear} onClose={sheet.firm ? () => {} : close}>
          <Sheet key={top} label={sheet.label} onBack={back}>
            <sheet.Body />
          </Sheet>
        </Veil>
      ) : (
        top === "picture" && <Picture />
      )}
    </>
  );
}
