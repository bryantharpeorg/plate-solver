// A mosaic's map (095): its panels as they lie on the sky, panel 1 at the north-east corner.
// North is up and east is to the left. The Add form's cells are buttons; progress's are list items.
import { useId } from "react";
import type { PanelState } from "../planWords";

export type PanelShare = "full" | "half" | "stars" | "out";

// The fill is the share: all of the cell, its lower half, its lower quarter, or a dashed outline
// with none.
const LOOK: Record<PanelShare, string> = {
  full: "border-ink bg-rule",
  half: "border-ink bg-linear-to-t from-rule from-50% to-transparent to-50%",
  stars: "border-ink bg-linear-to-t from-rule from-25% to-transparent to-25%",
  out: "border-dashed border-ink-2 text-ink-2",
};
const WORDS: Record<PanelShare, string> = {
  full: "full share",
  half: "half the share",
  stars: "stars only",
  out: "left out",
};

export function PanelMap({
  columns,
  shares,
  press,
}: {
  columns: number;
  /** One for each panel, in number order. */
  shares: PanelShare[];
  press: (number: number) => void;
}) {
  return (
    // A grid too wide for the page scrolls in this box, with room for the focus outline.
    <div role="group" aria-label="Panels" className="overflow-x-auto p-1">
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(2.75rem, 1fr))` }}>
        {shares.map((share, place) => (
          <button
            key={place}
            type="button"
            aria-label={`Panel ${place + 1}: ${WORDS[share]}`}
            className={`flex min-h-11 flex-col items-center justify-center border text-sm leading-tight ${LOOK[share]}`}
            onClick={() => press(place + 1)}
          >
            <span className="font-semibold">{place + 1}</span>
            <span>{share === "out" ? "out" : share}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Done is filled, the one being imaged is ruled heavily and left out is dashed, as in the form.
const STATE_LOOK: Record<PanelState, string> = {
  waiting: "border border-ink",
  now: "border-4 border-ink font-semibold",
  done: "border border-ink bg-rule",
  out: "border border-dashed border-ink-2 text-ink-2",
};

/** How far a mosaic has got: the list `Panels of <name>`, one entry a panel in number order. */
export function PanelProgress({
  name,
  columns,
  panels,
}: {
  name: string;
  columns: number;
  panels: { state: PanelState; words: string }[];
}) {
  const heading = useId();
  return (
    <div className="space-y-1">
      <p id={heading} className="group-title">{`Panels of ${name}`}</p>
      {/* Wider cells than the form's, so their words fit; too many columns scroll in this box. */}
      <div className="overflow-x-auto p-1">
        <ul
          aria-labelledby={heading}
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(4rem, 1fr))` }}
        >
          {panels.map(({ state, words }, place) => (
            <li
              key={place}
              aria-current={state === "now" ? "true" : undefined}
              className={`flex min-h-11 items-center justify-center p-1 text-center text-xs leading-tight ${STATE_LOOK[state]}`}
            >
              {words}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
