// The page says things in words. These few are the ones everybody already knows.
const PATHS = {
  next: "M9 5l7 7-7 7",
  find: "M15.6 15.6 21 21M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z",
  shut: "M6 6l12 12M18 6 6 18",
  on: "M5 12.5l4.5 4.5L19 7.5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, turn = 0 }: { name: IconName; turn?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={turn ? { rotate: `${turn}deg` } : undefined}>
      <path d={PATHS[name]} />
    </svg>
  );
}

export const Dots = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="4.5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19.5" cy="12" r="2" />
  </svg>
);

/** Up, needs a look, or down: told by shape first, so it reads the same in red light. */
export function Mark({ state }: { state: "up" | "look" | "down" | "waiting" | "ahead" }) {
  return (
    <svg className="icon" viewBox="0 0 12 12" aria-hidden="true">
      {state === "up" && <circle cx="6" cy="6" r="5" fill="currentColor" stroke="none" />}
      {state === "ahead" && <circle cx="6" cy="6" r="4.6" strokeWidth="1.4" opacity="0.55" />}
      {state === "look" && <path d="M6 1.6 11 10.6H1z" strokeWidth="1.8" />}
      {state === "down" && <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" strokeWidth="2.6" />}
      {state === "waiting" && <path className="turning" d="M6 1.2A4.8 4.8 0 1 1 1.2 6" strokeWidth="2" />}
    </svg>
  );
}
