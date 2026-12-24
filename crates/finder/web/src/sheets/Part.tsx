// What the pages of the telescope's parts have in common: how the part is, in one line that says what to do about it,
// and what can be done with it.
import type { ReactNode } from "react";
import { known, useNight } from "../console";
import { lineOf, type Gear, type Part as Which } from "../gear";
import { Icon, Mark } from "../look/icons";
import { Done, Said } from "./Veil";

const NAMES: Record<Which, string> = {
  computer: "Telescope computer",
  mount: "Mount",
  finder: "Finder camera",
  camera: "Camera",
};

/** `now`: what it is being asked to do this moment, in place of how it is. */
export function Part(p: { part: Which; now?: string | null; children?: ReactNode; foot?: ReactNode }) {
  const { part, now, children, foot } = p;
  const n = useNight();
  return (
    <>
      <h2>{NAMES[part]}</h2>
      <Said>
        <p>{now ?? (known(n) ? lineOf(n, part) : "This phone can't reach it now. It keeps trying.")}</p>
      </Said>
      <div className="settings">{children}</div>
      {foot}
      <Done />
    </>
  );
}

/** One thing that can be done, with what to know before under it. */
export function Row({ name, small, off, onTap }: { name: string; small?: string; off?: boolean; onTap: () => void }) {
  return (
    <button disabled={off} onClick={onTap}>
      {name} {small != null && <small>{small}</small>}
    </button>
  );
}

/** How one part of the telescope is, and the way to its page. `beside`: what can be done about it stands beside that. */
export function Door(p: { of: Pick<Gear, "name" | "state" | "words">; beside?: boolean; onTap: () => void }) {
  const { of, beside = false, onTap } = p;
  return (
    <button className="door" data-state={of.state} onClick={onTap}>
      <Mark state={of.state} />
      <b>{of.name}</b> <span className={beside ? "sr" : undefined}>{of.words}</span>
      {!beside && <Icon name="next" />}
    </button>
  );
}
