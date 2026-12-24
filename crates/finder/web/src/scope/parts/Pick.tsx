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
  typed,
}: {
  of: readonly (readonly [T, string])[];
  now: T;
  onPick: (v: T) => void;
  label: string;
  off?: boolean;
  /** What is picked is a number, and another one can be typed in its place. */
  typed?: Typed | null;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {of.map(([value, words]) =>
        value === now && typed != null && !off ? (
          <Exact key={value} now={words} picked {...typed} />
        ) : (
          <button key={value} aria-pressed={value === now} disabled={off} onClick={() => onPick(value)}>
            {words}
          </button>
        ),
      )}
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
  /** How it is read where it is not just the number that is there. */
  read?: (text: string) => number | null;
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

/** What is being typed, all of it marked at first. Enter or a tap elsewhere is the end of it, and Escape gives it up. */
export function Field({
  what,
  text,
  onType,
  onEnd,
}: {
  what: string;
  text: string;
  onType: (text: string) => void;
  onEnd: (kept: boolean) => void;
}) {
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
      onChange={(e) => onType(e.target.value)}
      onBlur={() => onEnd(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key !== "Escape") return;
        // Only what is being typed is given up, not the sheet it is on.
        e.stopPropagation();
        onEnd(false);
      }}
    />
  );
}

/**
 * What it is now. A tap makes it a field with that number in it, and Enter or a tap elsewhere sets what was typed.
 * `picked`: it is the one that is picked in a choice.
 */
function Exact({
  now,
  what,
  value,
  least,
  most,
  read = figure,
  onSet,
  picked,
}: Typed & { now: string; picked?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  // A third of a second has no end to it.
  const shown = String(Number(value.toPrecision(4)));
  if (text == null)
    return (
      <button
        className="exact"
        aria-label={`${what}: ${now}. Type another`}
        aria-pressed={picked}
        onClick={() => setText(shown)}
      >
        {now}
      </button>
    );
  const end = (kept: boolean) => {
    setText(null);
    const typed = !kept || text === shown ? null : read(text);
    // What is no number, or is the one that was there, changes nothing. What is too much is as much as there can be.
    const next = typed == null ? value : Math.min(most, Math.max(least, typed));
    if (next !== value) onSet(next);
  };
  return <Field what={what} text={text} onType={setText} onEnd={end} />;
}
