// The two ways to set something: pick one of a few, or go up and down in steps. Whoever wants a certain number
// taps the one that is there and types it.
import { useState } from "react";
import { figure } from "../words";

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

/** The number between less and more can be typed too. */
export interface Typed {
  /** What it is the number of, for somebody who cannot see it. */
  what: string;
  value: number;
  least: number;
  most: number;
  onSet: (value: number) => void;
}

/** Less and more, with what it is now between them. A way it cannot go is given as null. */
export function Step({
  now,
  less,
  more,
  onLess,
  onMore,
  typed,
}: {
  now: string;
  less: string;
  more: string;
  onLess: (() => void) | null;
  onMore: (() => void) | null;
  typed?: Typed | null;
}) {
  return (
    <div className="step">
      <button aria-label={less} disabled={onLess == null} onClick={() => onLess?.()}>
        −
      </button>
      {typed != null ? <Exact now={now} {...typed} /> : <b>{now}</b>}
      <button aria-label={more} disabled={onMore == null} onClick={() => onMore?.()}>
        +
      </button>
    </div>
  );
}

/** What it is now. A tap makes it a field with that number in it, and Enter or a tap elsewhere sets what was typed. */
function Exact({ now, what, value, least, most, onSet }: Typed & { now: string }) {
  const [text, setText] = useState<string | null>(null);
  if (text == null)
    return (
      <button className="exact" aria-label={`${what}: ${now}. Type another`} onClick={() => setText(String(value))}>
        {now}
      </button>
    );
  const done = () => {
    setText(null);
    const typed = figure(text);
    // What is no number, or is the one that was there, changes nothing. What is too much is as much as there can be.
    const next = typed == null ? value : Math.min(most, Math.max(least, typed));
    if (next !== value) onSet(next);
  };
  return (
    <input
      className="exact"
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      autoFocus
      aria-label={what}
      value={text}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key !== "Escape") return;
        // Only what is being typed is given up, not the sheet it is on.
        e.stopPropagation();
        setText(null);
      }}
    />
  );
}
