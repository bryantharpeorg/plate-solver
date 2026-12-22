// A mosaic's map (095): its panels as they lie on the sky, panel 1 at the north-east corner.
// North is up and east is to the left.

export type PanelShare = "full" | "half" | "out";

// The fill is the share: all of the cell, its lower half, or a dashed outline with none.
const LOOK: Record<PanelShare, string> = {
  full: "border-ink bg-rule",
  half: "border-ink bg-linear-to-t from-rule from-50% to-transparent to-50%",
  out: "border-dashed border-ink-2 text-ink-2",
};
const WORDS: Record<PanelShare, string> = { full: "full share", half: "half the share", out: "left out" };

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
