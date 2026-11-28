// The Centre block (057 US6): the button that centres the session's target, the solved imaging
// frame's picture to tap, and the console's words for the last centring. The words follow the
// session's own axis_move, as the Nudge block's do (055), and nothing else.
import { useState, type MouseEvent } from "react";
import { postCentre, type ImagingView, type ObservingSession } from "../api";

/** A centring the console answered: what it is of, its offset, the session it was asked over, and whether its step showed. */
interface Asked {
  what: string;
  offset: number;
  over: ObservingSession | undefined;
  seen: boolean;
}

/** The offset in words: whole arcseconds under 600″, else arcminutes to one decimal (FR-015). */
function offsetWords(arcsec: number): string {
  return Math.round(arcsec) < 600 ? `${Math.round(arcsec)}″` : `${(arcsec / 60).toFixed(1)}′`;
}

/** FR-015's rule: "Centring" until a session after the answer has shown the step moving, then its end. */
function statusOf(asked: Asked, session: ObservingSession | undefined): string {
  const move = session?.axis_move;
  if (!asked.seen || (move?.tool === "centre" && move.state === "moving")) {
    return `Centring ${asked.what}: ${offsetWords(asked.offset)} from the centre…`;
  }
  if (move?.tool === "centre" && move.state === "halted") return `Centring stopped: ${move.reason ?? "halted"}`;
  return `Centred ${asked.what} · Track holds it. Take another imaging frame to check.`;
}

export function CentreBlock({
  view,
  session,
  onChange,
}: {
  view: ImagingView;
  session?: ObservingSession;
  onChange?: () => void;
}) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const [pending, setPending] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const frame = view.frame;
  // The latest frame, saved, and solved by the latest solve (FR-014).
  const solved = frame?.state === "saved" && view.solve?.state === "solved" && view.solve.frame_id === frame.id;
  const target = session?.target ?? null;
  const name = target ? (target.messier ?? target.id) : null;

  // The step is seen when a session read after the answer shows it moving. Set while rendering,
  // as ImagingPage keeps its last picture, so the same render already reads the step.
  const move = session?.axis_move;
  if (asked && !asked.seen && session !== asked.over && move?.tool === "centre" && move.state === "moving") {
    setAsked({ ...asked, seen: true });
  }

  const centre = async (point: { frame_id: number; x: number; y: number } | undefined, what: string) => {
    setAlert(null);
    setAsked(null);
    setPending(true);
    try {
      const answer = await postCentre(point);
      setAsked({ what, offset: answer.offset_arcsec, over: session, seen: false });
      onChange?.();
    } catch (e) {
      setAlert(e instanceof Error ? e.message : "The telescope could not be centred. Try again.");
    } finally {
      setPending(false);
    }
  };

  // A click on the picture posts its pixel in the frame's own size, from the picture's box.
  const tap = (event: MouseEvent<HTMLImageElement>) => {
    if (!solved || frame == null || frame.width == null || frame.height == null || pending) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * frame.width;
    const y = ((event.clientY - box.top) / box.height) * frame.height;
    void centre({ frame_id: frame.id, x, y }, "the tapped point");
  };

  return (
    <section aria-labelledby="centre-title" className="space-y-3">
      <h2 id="centre-title" className="section-title">
        Centre
      </h2>
      <div className="space-y-3 border-y border-rule py-4">
        <p className="quiet">
          With Track on, take an imaging frame and solve it, then centre the target or tap a point of the solved frame.
          It needs no solve of the finder camera.
        </p>
        {name != null && (
          <button
            type="button"
            className="button"
            disabled={!solved || pending}
            onClick={() => void centre(undefined, name)}
          >
            {`Centre ${name}`}
          </button>
        )}
        {solved && frame != null && (
          <div className="border border-ink bg-photo">
            <img
              src={`/api/imaging/frames/${frame.id}/preview.jpg`}
              alt={`Solved imaging frame ${frame.id}: tap a point to centre it`}
              className="photo block h-auto w-full cursor-crosshair"
              onClick={tap}
            />
          </div>
        )}
        {asked && <p role="status">{statusOf(asked, session)}</p>}
        {alert && <p role="alert">{alert}</p>}
      </div>
    </section>
  );
}
