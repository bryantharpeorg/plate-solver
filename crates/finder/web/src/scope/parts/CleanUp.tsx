// One press that cleans up the photograph up close, and two lines to set how it is to look then.
import type { ComponentProps, CSSProperties } from "react";
import type { Look } from "../look/clean";
import { Cleaned } from "../look/Cleaned";
import { useLook } from "./looks";

/** The console's picture so far, in the window. It looks there as it does up close. */
export function SoFar({ target, ...photo }: Omit<ComponentProps<typeof Cleaned>, "look"> & { target: string }) {
  return <Cleaned {...photo} look={useLook(target)} />;
}

function Line({ name, at, onSet }: { name: string; at: number; onSet: (at: number) => void }) {
  return (
    <label>
      <span>{name}</span>
      <input
        type="range"
        value={Math.round(100 * at)}
        style={{ "--at": at } as CSSProperties}
        onChange={(e) => onSet(Number(e.currentTarget.value) / 100)}
      />
    </label>
  );
}

export function CleanUp({
  look,
  dark,
  onPress,
  onSet,
}: {
  look: Look | null;
  /** How dark its sky is as long as nobody has set it. */
  dark: number;
  onPress: () => void;
  onSet: (look: Look) => void;
}) {
  return (
    <div className="clean">
      <button className="quiet" aria-pressed={look != null} onClick={onPress}>
        Clean up
      </button>
      {look == null ? (
        <p>
          <span>Changes how it looks.</span> <span>Deletes nothing.</span>
        </p>
      ) : (
        <div>
          <Line name="Brightness" at={look.bright} onSet={(bright) => onSet({ ...look, bright })} />
          <Line name="Darker sky" at={look.dark ?? dark} onSet={(dark) => onSet({ ...look, dark })} />
        </div>
      )}
    </div>
  );
}
