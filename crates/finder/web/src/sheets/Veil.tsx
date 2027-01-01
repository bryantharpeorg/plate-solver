// What every sheet over the page has in common: the page behind goes dark, the keyboard belongs to the sheet, and the
// last button leads back to the night.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cablesFree, halt, useDoing } from "../actions";
import { useNight } from "../console";
import { stirring } from "../guide";
import { close } from "../ui";

/** Where the keyboard was before anything lay over the page, and how much has it now. */
let home: HTMLElement | null = null;
let held = 0;

/** Takes the keyboard for what lies on top, and gives it back to where it was once nothing does any more. */
export function useHold(shut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  // Escape shuts it wherever the keyboard is: a button that goes grey under a press lets go of it.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [shut]);
  // At once: the page behind lets go of the keyboard as soon as it is covered.
  useLayoutEffect(() => {
    if (held === 0) home = document.activeElement as HTMLElement | null;
    held += 1;
    ref.current?.focus();
  }, []);
  useEffect(
    () => () => {
      held -= 1;
      if (held === 0) home?.focus?.();
    },
    [],
  );
  return ref;
}

/**
 * The page behind it is dark, or `clear` where the picture on it answers what is set on this sheet, and a press there is
 * as good as Done.
 */
export function Veil({ clear, onClose, children }: { clear?: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <div className="veil" data-clear={clear || undefined} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  );
}

export function Sheet({ label, onBack, children }: { label: string; onBack: () => void; children: ReactNode }) {
  const ref = useHold(onBack);
  return (
    <div className="over" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
      {children}
    </div>
  );
}

/** Why the last order was refused, in place of what there is to say otherwise. */
export function Said({ children }: { children?: ReactNode }) {
  const { busy, refusal, cable } = useDoing();
  if (refusal == null) return children;
  return (
    <>
      <p className="refused" role="alert">
        {refusal}
      </p>
      {cable && (
        <div className="others">
          <button className="quiet" disabled={busy != null} onClick={() => void cablesFree()}>
            My cables are free
          </button>
        </div>
      )}
    </>
  );
}

/** The page's own Stop is covered, and whatever somebody is looking at, it takes one press. It stands beside the way out. */
export function Halt() {
  if (!stirring(useNight())) return null;
  return (
    <button
      className="stop"
      aria-label="Stop the telescope"
      onClick={() => {
        close();
        void halt();
      }}
    >
      Stop
    </button>
  );
}

/** Back to the night, from however far in. */
export function Done() {
  return (
    <div className="buttons">
      <Halt />
      <button onClick={close}>Done</button>
    </div>
  );
}
