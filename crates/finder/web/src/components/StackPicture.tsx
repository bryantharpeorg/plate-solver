import type { StackView } from "../api";
import { useColourHold } from "../useColourHold";

function exposure(seconds: number): string {
  const whole = Math.floor(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

export function StackPicture({ stack, night }: { stack: StackView; night: boolean }) {
  const { held, bind } = useColourHold(night);
  if (!stack.preview) return null;
  return (
    <figure aria-label="Stack picture" className="space-y-3">
      <div className="touch-none overflow-hidden border border-ink bg-photo">
        <img
          alt={`Stack of ${stack.stacked} subs`}
          src={stack.preview}
          className={held ? "block h-auto w-full" : "photo block h-auto w-full"}
        />
      </div>
      <figcaption className="quiet">{`Stack of ${stack.stacked} subs · ${exposure(stack.exposure_s)} of exposure`}</figcaption>
      {night && (
        <>
          <button type="button" className="button" aria-pressed={held} {...bind}>
            Hold to see colour
          </button>
          <p className="quiet">
            The picture is red at night. Hold the control to see its colours for up to 10 seconds.
          </p>
        </>
      )}
    </figure>
  );
}
