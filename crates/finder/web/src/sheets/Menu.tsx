// Behind the dots: the light the page is in, the telescope's parts, and Stop. Out of reach of the telescope, the
// photographs that this phone has a copy of.
import { useState } from "react";
import { halt } from "../actions";
import { known, useNight } from "../console";
import { doors } from "../gear";
import { chooseGround, chosenLight, useGround, type Ground } from "../look/ground";
import { Pick } from "../parts/Pick";
import { useRuns } from "../parts/runs";
import { useShots } from "../parts/shots";
import { close, open } from "../ui";
import { Door, Row } from "./Part";

const LIGHT: readonly (readonly [Exclude<Ground, "red">, string])[] = [
  ["auto", "Auto"],
  ["light", "Light"],
  ["dark", "Dark"],
];

export function Menu() {
  const n = useNight();
  const ground = useGround();
  const [all, here] = [useRuns(), useShots()];
  const copies = n.paired && !n.online && all.some(({ run }) => here.has(run));
  const [white, setWhite] = useState<Exclude<Ground, "red">>(ground === "red" ? chosenLight() : ground);
  return (
    <div className="settings">
      <div>
        Red light
        <Pick
          label="Red light"
          of={[
            ["off", "Off"],
            ["on", "On"],
          ]}
          now={ground === "red" ? "on" : "off"}
          onPick={(v) => chooseGround(v === "on" ? "red" : white)}
        />
      </div>
      {ground !== "red" && (
        <div>
          Screen
          <Pick
            label="Screen"
            of={LIGHT}
            now={white}
            onPick={(v) => {
              setWhite(v);
              chooseGround(v);
            }}
          />
        </div>
      )}
      {known(n) && doors(n).map((it) => <Door key={it.key} of={it} onTap={() => open(it.part)} />)}
      {/* The computer's own page, which leads there otherwise, has nothing to say now. */}
      {copies && <Row name="Photographs" onTap={() => open("photographs")} />}
      <button
        className="halt"
        onClick={() => {
          close();
          void halt();
        }}
      >
        Stop the telescope <small>Both motors</small>
      </button>
    </div>
  );
}
