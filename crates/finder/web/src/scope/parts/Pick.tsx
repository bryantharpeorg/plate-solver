// The two ways to set something: pick one of a few, or go up and down in steps.

export function Pick<T extends string>({
  of,
  now,
  onPick,
  label,
  off,
}: {
  of: readonly (readonly [T, string])[];
  now: T;
  onPick: (v: T) => void;
  label: string;
  off?: boolean;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {of.map(([value, words]) => (
        <button key={value} aria-pressed={value === now} disabled={off} onClick={() => onPick(value)}>
          {words}
        </button>
      ))}
    </div>
  );
}

/** Less and more, with what it is now between them. A way it cannot go is given as null. */
export function Step({
  now,
  less,
  more,
  onLess,
  onMore,
}: {
  now: string;
  less: string;
  more: string;
  onLess: (() => void) | null;
  onMore: (() => void) | null;
}) {
  return (
    <div className="step">
      <button aria-label={less} disabled={onLess == null} onClick={() => onLess?.()}>
        −
      </button>
      <b>{now}</b>
      <button aria-label={more} disabled={onMore == null} onClick={() => onMore?.()}>
        +
      </button>
    </div>
  );
}
